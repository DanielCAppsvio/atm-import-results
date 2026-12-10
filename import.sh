#!/usr/bin/env bash
set -euo pipefail

if ! node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(major > 22 || (major === 22 && minor >= 12) ? 0 : 1)'; then
    echo "::error::This action needs Node.js 22.12 or newer (found $(node --version)). Add actions/setup-node before this step."
    exit 1
fi

work_dir="$(mktemp -d)"
trap 'rm -rf "$work_dir"' EXIT

if [ -n "${INPUT_CONNECTION:-}" ]; then
    node "$ACTION_PATH/state.mjs" connection "$work_dir/connection.env"
    # shellcheck disable=SC1091
    source "$work_dir/connection.env"
fi
if [ -z "${ATM_CLOUD_ID:-}" ] && [ -n "${ATM_SITE:-}" ]; then
    if ! ATM_CLOUD_ID="$(curl -fsS "https://$ATM_SITE/_edge/tenant_info" | node -pe 'JSON.parse(require("fs").readFileSync(0, "utf8")).cloudId')" || [ -z "$ATM_CLOUD_ID" ] || [ "$ATM_CLOUD_ID" = "undefined" ]; then
        echo "::error::Cannot find the Jira site $ATM_SITE. Check the site address used on the connection page."
        exit 1
    fi
fi
for name in ATM_CLOUD_ID ATM_APP_ID ATM_ENV_ID ATM_CLIENT_ID ATM_CLIENT_SECRET ATM_REFRESH_TOKEN; do
    if [ -z "${!name:-}" ]; then
        echo "::error::$name is missing. Pass the connection input, or every separate connection input."
        exit 1
    fi
done
echo "::add-mask::$ATM_CLIENT_SECRET"
echo "::add-mask::$ATM_REFRESH_TOKEN"
export ATM_CLOUD_ID ATM_APP_ID ATM_ENV_ID ATM_CLIENT_ID ATM_CLIENT_SECRET ATM_REFRESH_TOKEN
export ATM_SEED_TOKEN="$ATM_REFRESH_TOKEN"

artifact_name="$(node "$ACTION_PATH/state.mjs" name)"
artifact_query='[.artifacts[] | select(.expired | not)] | sort_by(.created_at) | last | .id // empty'
if ! artifact_id="$(gh api "repos/$GITHUB_REPOSITORY/actions/artifacts?name=$artifact_name&per_page=100" --jq "$artifact_query")"; then
    echo "::error::Cannot read the workflow artifacts that hold the current refresh token. Give the job 'permissions: actions: read'."
    exit 1
fi
if [ -n "$artifact_id" ]; then
    gh api "repos/$GITHUB_REPOSITORY/actions/artifacts/$artifact_id/zip" > "$work_dir/state.zip"
    unzip -p "$work_dir/state.zip" "$STATE_FILE_NAME" > "$work_dir/state.json"
    if stored_token="$(node "$ACTION_PATH/state.mjs" open "$work_dir/state.json")"; then
        echo "::add-mask::$stored_token"
        export ATM_REFRESH_TOKEN="$stored_token"
        echo "Using the refresh token stored by an earlier run"
    else
        echo "::warning::The refresh token stored by an earlier run cannot be opened; using the one from the connection"
    fi
else
    echo "No refresh token stored by an earlier run; using the one from the connection"
fi

rotated_token_file="$work_dir/rotated-token"
export ATM_REFRESH_TOKEN_FILE="$rotated_token_file"

files=()
for file in $INPUT_FILES; do
    if [ -f "$file" ]; then
        files+=("$file")
    else
        echo "::warning::Report $file not found, skipping"
    fi
done
if [ "${#files[@]}" -eq 0 ]; then
    echo "::error::None of the report files exist"
    exit 1
fi

args=(results import "${files[@]}" --markdown-summary "$GITHUB_STEP_SUMMARY")
if [ -n "$INPUT_TEST_EXECUTION_KEY" ]; then
    args+=(--test-execution "$INPUT_TEST_EXECUTION_KEY")
else
    summary="${INPUT_SUMMARY:-CI run #$GITHUB_RUN_NUMBER – $GITHUB_REF_NAME @ ${GITHUB_SHA:0:7}}"
    args+=(--project-id "$INPUT_PROJECT_ID" --issue-type-id "$INPUT_ISSUE_TYPE_ID" --summary "$summary")
fi
[ "$INPUT_ADD_MISSING_TEST_CASES" = "true" ] || args+=(--no-add-missing-test-cases)
[ "$INPUT_CREATE_MISSING_TEST_CASES" != "true" ] || args+=(--create-missing-test-cases)
[ "$INPUT_FAIL_ON_NOT_IMPORTED" != "true" ] || args+=(--fail-on-not-imported)

status=0
node "$ACTION_PATH/atm.mjs" "${args[@]}" || status=$?

if [ -s "$rotated_token_file" ]; then
    state_dir="$RUNNER_TEMP/atm-import-results"
    mkdir -p "$state_dir"
    node "$ACTION_PATH/state.mjs" seal "$rotated_token_file" "$state_dir/$STATE_FILE_NAME"
    {
        echo "state-file=$state_dir/$STATE_FILE_NAME"
        echo "state-name=$artifact_name"
    } >> "$GITHUB_OUTPUT"
fi

exit "$status"
