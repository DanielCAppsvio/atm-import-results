var g=["read:forge-app:jira","read:test:custom","write:test:custom","read:configuration:custom","write:configuration:custom","use:rest-api:custom","offline_access"],l=({clientId:e,redirectUri:t,state:r})=>{let n=new URLSearchParams({audience:"api.atlassian.com",client_id:e,scope:g.join(" "),redirect_uri:t,state:r,response_type:"code",prompt:"consent"});return`${w}?${n}`},p=async({clientId:e,clientSecret:t,code:r,redirectUri:n},f=fetch)=>{let d=await f(S,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({grant_type:"authorization_code",client_id:e,client_secret:t,code:r,redirect_uri:n})}),i=await d.json().catch(()=>({}));if(!d.ok)throw new Error(`Atlassian rejected the authorization code: ${i.error_description??i.error??d.status}`);if(!i.refresh_token)throw new Error("Atlassian returned no refresh token. The integration must allow the offline_access scope.");return{refreshToken:i.refresh_token}},w="https://auth.atlassian.com/authorize",S="https://auth.atlassian.com/oauth/token";var m=({clientId:e,clientSecret:t,refreshToken:r})=>{let n=JSON.stringify({clientId:e,clientSecret:t,refreshToken:r});return btoa(String.fromCharCode(...new TextEncoder().encode(n)))},u="ATM_CONNECTION";var _=()=>{o("callback-url").textContent=s(),o("connect-form").addEventListener("submit",r=>{r.preventDefault(),v(A())}),o("restart").addEventListener("click",I),o("copy-value").addEventListener("click",C);let e=new URLSearchParams(location.search),t=x();e.has("error")?h(new Error(e.get("error_description")??e.get("error"))):e.has("code")?(history.replaceState(null,"",s()),y(t,e.get("code"),e.get("state")).catch(h)):c("form-view")},v=e=>{let t=O();sessionStorage.setItem(a,JSON.stringify({...e,state:t})),location.assign(l({clientId:e.clientId,redirectUri:s(),state:t}))},y=async(e,t,r)=>{if(!e||e.state!==r)throw new Error("This page has no connection in progress. Start again from the form.");c("progress-view"),E("step-token","active");let n=await p({...e,code:t,redirectUri:s()});E("step-token","done"),sessionStorage.removeItem(a),T(m({...e,refreshToken:n.refreshToken}))},T=e=>{o("secret-name").textContent=u,o("secret-value").value=e,o("workflow-snippet").textContent=L,c("done-view")},C=async()=>{await navigator.clipboard.writeText(o("secret-value").value),o("copy-value").textContent="Copied",setTimeout(()=>{o("copy-value").textContent="Copy value"},U)},h=e=>{sessionStorage.removeItem(a),o("error-message").textContent=e.message,c("error-view")},I=()=>{sessionStorage.removeItem(a),location.assign(s())},A=()=>Object.fromEntries(N.map(e=>[e,o(e).value.trim()])),x=()=>{let e=sessionStorage.getItem(a);return e?JSON.parse(e):void 0},c=e=>b.forEach(t=>{o(t).hidden=t!==e}),E=(e,t)=>{o(e).dataset.state=t},O=()=>Array.from(crypto.getRandomValues(new Uint8Array(k)),e=>e.toString(16).padStart(2,"0")).join(""),s=()=>`${location.origin}${location.pathname}`,o=e=>document.getElementById(e),a="atm-ci-connect",k=16,U=2e3,N=["clientId","clientSecret"],b=["form-view","progress-view","done-view","error-view"],L=`jobs:
  test:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      actions: read
    steps:
      # ... run the tests so that they write a JUnit XML report ...

      - name: Upload results to ATM
        if: always()
        uses: DanielCAppsvio/atm-import-results@v1
        with:
          files: reports/junit.xml
          site: your-site.atlassian.net
          project-id: \${{ vars.ATM_PROJECT_ID }}
          issue-type-id: \${{ vars.ATM_TEST_EXECUTION_ISSUE_TYPE_ID }}
          connection: \${{ secrets.${u} }}`;_();
