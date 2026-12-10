#!/usr/bin/env bash
set -euo pipefail

if ! node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(major > 22 || (major === 22 && minor >= 12) ? 0 : 1)'; then
    echo "::error::This action needs Node.js 22.12 or newer (found $(node --version)). Add actions/setup-node before this step."
    exit 1
fi

rotated_token_file="$(mktemp)"
trap 'rm -f "$rotated_token_file"' EXIT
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
    if [ -n "${GH_TOKEN:-}" ]; then
        gh secret set "$INPUT_REFRESH_TOKEN_SECRET_NAME" --repo "$GITHUB_REPOSITORY" < "$rotated_token_file"
        echo "Stored the rotated refresh token in the $INPUT_REFRESH_TOKEN_SECRET_NAME secret"
    else
        echo "::warning::Atlassian rotated the refresh token but secrets-token is not set: the $INPUT_REFRESH_TOKEN_SECRET_NAME secret is now stale"
    fi
fi

exit "$status"
