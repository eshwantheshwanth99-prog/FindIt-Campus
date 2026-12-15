const signinHTML="<h2>Sign in to FindIt</h2>\n<p class=\"hint\">Students and professors use the same sign-in.</p>\n<div id=\"choices\">\n<div class=\"providers\">\n<button class=\"provider\" id=\"google\" hidden>\n<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path fill=\"#4285F4\" d=\"M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09Z\"/><path fill=\"#34A853\" d=\"M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.04-3.71 1.04-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0012 23Z\"/><path fill=\"#FBBC05\" d=\"M5.84 14.09a6.6 6.6 0 010-4.18V7.07H2.15a11 11 0 000 9.86Z\"/><path fill=\"#EA4335\" d=\"M12 5.38c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.57 10.57 0 0012 1a11 11 0 00-9.85 6.07l3.69 2.84C6.71 7.31 9.14 5.38 12 5.38Z\"/></svg>Continue with Google</button>\n<button class=\"provider\" id=\"github\" hidden>\n<svg viewBox=\"0 0 16 16\" aria-hidden=\"true\"><path fill=\"#17191b\" d=\"M8 0C3.58 0 0 3.58 0 8a8 8 0 005.47 7.59c.4.07.55-.17.55-.38l-.01-1.49c-2.23.48-2.7-1.08-2.7-1.08-.36-.92-.89-1.17-.89-1.17-.73-.5.06-.49.06-.49.8.06 1.22.82 1.22.82.71 1.22 1.87.87 2.33.67.07-.51.28-.87.51-1.07-1.78-.2-3.65-.89-3.65-3.96 0-.87.31-1.59.82-2.15-.08-.2-.35-1.02.08-2.12 0 0 .67-.21 2.2.82a7.72 7.72 0 014.01 0c1.53-1.03 2.2-.82 2.2-.82.43 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.08-1.87 3.75-3.66 3.95.29.25.54.74.54 1.49l-.01 2.33c0 .21.15.46.55.38A8 8 0 008 0Z\"/></svg>Continue with GitHub</button>\n<a class=\"provider\" id=\"chat\" href=\"CHAT_LOGIN\" target=\"_top\">Sign in with ChatGPT</a>\n</div>\n<div id=\"mail-option\" hidden><p class=\"divide\">or</p>\n<button class=\"primary\" id=\"use-email\">Continue with email</button>\n<p class=\"switch\">New to FindIt? <button id=\"signup\" class=\"text-action\">Create account</button></p></div>\n<p class=\"local\">Use the same sign-in method each time. Existing ChatGPT classrooms stay with your ChatGPT account.</p>\n</div>\n<form id=\"credentials\" method=\"post\" hidden>\n<label>Email address<input id=\"email\" type=\"email\" required autocomplete=\"email\" maxlength=\"254\" placeholder=\"you@college.edu\"></label>\n<label>Password<input id=\"pass\" type=\"password\" required autocomplete=\"current-password\"></label>\n<button class=\"go\" id=\"submit-mail\">Sign in</button>\n<button type=\"button\" class=\"text-action\" id=\"reset\">Forgot password?</button>\n<button type=\"button\" class=\"text-action\" id=\"change\">Create account</button>\n<button type=\"button\" class=\"text-action\" id=\"back\">Other sign-in options</button>\n</form>\n<div id=\"verify\" hidden><p class=\"local\">Open the verification link in your email, then come back to this tab.</p>\n<button class=\"primary\" id=\"done\">I verified my email</button>\n<button class=\"text-action\" id=\"resend\">Resend email</button>\n<button class=\"text-action\" id=\"cancel-login\">Use another account</button></div>\n"
const signinScript="// Session persistence is per tab. A class URL is never a login credential.\n(async()=>{\nconst el=id=>document.getElementById(id)\nconst message=(s,error=false)=>{\n  if(!el('message'))return\n  el('message').classList.toggle('error',error)\n  el('message').textContent=s\n}\nconst errors={\n 'auth/email-already-in-use':'Try signing in or resetting your password.',\n 'auth/invalid-email':'Enter a valid email address.',\n 'auth/invalid-credential':'Check your email and password or use your original sign-in method.',\n 'auth/weak-password':'Choose a stronger password with at least 8 characters.',\n 'auth/too-many-requests':'Please wait a few minutes and try again.',\n 'auth/popup-blocked':'Allow pop-ups for FindIt and try again.',\n 'auth/popup-closed-by-user':'Sign-in was cancelled.',\n 'auth/unauthorized-domain':'This site needs to be added to the Firebase authorized domains.',\n 'auth/operation-not-allowed':'This sign-in method is not enabled in Firebase.',\n 'auth/cancelled-popup-request':'Another sign-in request is open. Close it and try again.',\n 'auth/network-request-failed':'Check your connection and try again.',\n 'auth/account-exists-with-different-credential':'This email already has an account. Use your original sign-in method.',\n 'auth/user-disabled':'This account has been disabled.'\n}\nlet busy=false\nasync function run(task){\n  if(busy)return\n  busy=true\n  message('')\n  const controls=document.querySelectorAll('.account button')\n  controls.forEach(b=>b.disabled=true)\n  try{await task()}catch(e){message(errors[e.code]||('Could not sign in ('+(/^auth\\/[a-z-]+$/.test(e.code)?e.code:e.name)+'). Try another method.'),true)}\n  finally{busy=false;controls.forEach(b=>b.disabled=false)}\n}\nconst panel=(name,title)=>{\n  for(const id of ['choices','credentials','verify'])el(id).hidden=name!==id\n  document.querySelector('.account h2').textContent=title\n  message('')\n}\ntry{\n  const config=await (await fetch('/web-config')).json()\n  const [{initializeApp},sdk]=await Promise.all([\n    import('https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js'),\n    import('https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js')\n  ])\n  const auth=sdk.initializeAuth(initializeApp(config),{persistence:sdk.browserSessionPersistence,popupRedirectResolver:sdk.browserPopupRedirectResolver})\n  auth.useDeviceLanguage()\n  await auth.authStateReady()\n  const logout=async()=>{await sdk.signOut(auth);location.replace('/')}\n  window.findItLogout=logout\n  const openPage=async(user)=>{\n    if(!user.emailVerified){\n      panel('verify','Verify your email')\n      message('Verify '+user.email+' to continue.')\n      return\n    }\n    const authenticated=async(url,options={})=>{\n      const dest=new URL(url,location.href)\n      if(dest.origin!==location.origin || auth.currentUser?.uid!==user.uid)throw Error('Sign in again.')\n      const headers=new Headers(options.headers)\n      headers.set('X-FindIt-Token',await user.getIdToken())\n      return fetch(dest,{...options,headers,redirect:'error'})\n    }\n    window.findItFetch=authenticated\n    const result=await authenticated(location.pathname)\n    if(!result.ok){\n      if(result.status===401)await sdk.signOut(auth)\n      panel('choices','Sign in to FindIt')\n      message(result.status===401?'Please sign in again.':'Unable to open your account right now. Please try again.',true)\n      return\n    }\n    const doc=new DOMParser().parseFromString(await result.text(),'text/html')\n    const dashboard=!!doc.getElementById('filters')\n    if(!dashboard&&!doc.getElementById('join'))throw Error('Unexpected page')\n    doc.querySelectorAll('script').forEach(node=>node.remove())\n    document.title=doc.title\n    document.body.replaceChildren(...doc.body.childNodes)\n    const loadScript=src=>{const node=document.createElement('script');node.src=src;node.async=false;document.head.append(node)}\n    loadScript('/portal.js')\n    if(dashboard)loadScript('/search.js')\n  }\n  const verify=async user=>{\n    if(!user.email){await sdk.signOut(auth);message('No email was shared. Use another sign-in option.',true);return}\n    await openPage(user)\n    if(!user.emailVerified){\n      await sdk.sendEmailVerification(user)\n      message('Verification sent to '+user.email+'. Check your spam folder too.')\n    }\n  }\n  let joining=false\n  const emailForm=create=>{\n    joining=create\n    panel('credentials',create?'Create your account':'Sign in with email')\n    el('pass').autocomplete=create?'new-password':'current-password'\n    el('pass').minLength=create?8:1\n    el('pass').placeholder=create?'At least 8 characters':'Your FindIt password'\n    el('pass').value=''\n    el('reset').hidden=create\n    el('submit-mail').textContent=create?'Create account':'Sign in'\n    el('change').textContent=create?'Already registered? Sign in':'Create account'\n    el('email').focus()\n  }\n  el('use-email').onclick=()=>emailForm(false)\n  el('signup').onclick=()=>emailForm(true)\n  el('change').onclick=()=>emailForm(!joining)\n  el('back').onclick=()=>{el('pass').value='';panel('choices','Sign in to FindIt')}\n  el('credentials').onsubmit=event=>{\n    event.preventDefault()\n    run(async()=>{\n      const login=joining?sdk.createUserWithEmailAndPassword:sdk.signInWithEmailAndPassword\n      const result=await login(auth,el('email').value.trim(),el('pass').value)\n      el('pass').value=''\n      await verify(result.user)\n    })\n  }\n  el('reset').onclick=()=>run(async()=>{\n    if(!el('email').reportValidity())return\n    await sdk.sendPasswordResetEmail(auth,el('email').value.trim())\n    message('If this email has an account, check your inbox for a reset link.')\n  })\n  el('done').onclick=()=>run(async()=>{\n    await auth.currentUser.reload()\n    await auth.currentUser.getIdToken(true)\n    await openPage(auth.currentUser)\n  })\n  el('resend').onclick=()=>run(async()=>{await sdk.sendEmailVerification(auth.currentUser);message('Check your inbox for a new link.')})\n  el('cancel-login').onclick=()=>run(logout)\n  el('mail-option').hidden=false\n  for(const name of ['google','github']){\n    if(!config[name])continue\n    el(name).hidden=false\n    el(name).onclick=()=>run(async()=>{\n      const provider=name==='google'?new sdk.GoogleAuthProvider():new sdk.GithubAuthProvider()\n      if(name==='google')provider.setCustomParameters({prompt:'select_account'})\n      else provider.addScope('user:email')\n      await verify((await sdk.signInWithPopup(auth,provider)).user)\n    })\n  }\n  if(auth.currentUser)await run(()=>openPage(auth.currentUser))\n}catch{message('Email and social sign-in could not load. Refresh the page or use ChatGPT.',true)}\n})()\n"
const css="* { box-sizing: border-box; }\nbody { margin: auto; width: min(1050px,92%); background: #f6f7fb; color: #14223f; font: 16px/1.45 system-ui,sans-serif; }\nheader, .logo, .bar { display: flex; align-items: center; }\nheader { padding: 23px 0; gap: 18px; }\n.logo { font-size: 27px; letter-spacing: -1.3px; font-weight: 800; gap: 5px; }\n.subtitle { color: #56627a; border-left: 1px solid #cbd2df; padding-left: 18px; font-size: 14px; }\na, #clear { font-size: 14px; font-weight: 650; color: #2347c3; text-decoration: none; margin-left: auto; }\na:hover, #clear:hover { text-decoration: underline; }\n.hero { position: relative; background: #234bdd; color: white; border-radius: 22px; padding: 36px 38px; }\n.art { position: absolute; top: 12px; right: 32px; width: 260px; }\nh1,h2,h3,p { margin: 0; }\nh1 { font-size: clamp(32px,5vw,47px); line-height: 1.15; letter-spacing: -1.9px; }\n.hero p { color: #e6ecff; margin: 8px 0 26px; }\nform { display: grid; grid-template-columns: 1.4fr 1fr 1fr .68fr; align-items: end; gap: 13px; }\nlabel { font-size: 13px; font-weight: 600; }\ninput,select,button { color: inherit; font: inherit; border: none; border-radius: 9px; }\ninput, select { display: block; margin-top: 6px; padding: 0 14px; width: 100%; height: 48px; font-size: 15px; background: white; color: #15223d; font-weight: 450; }\nbutton { cursor: pointer; }\n.go { font-weight: 700; background: #ffda64; color: #17264a; height: 48px; }\n.go:hover { background: #ffe895; }\n.hero :focus-visible { outline: 3px solid #ffdb63; outline-offset: 2px; }\n.bar { margin: 30px 0 15px; }\nh2 { font-size: 21px; letter-spacing: -.55px; }\n#clear { background: none; padding: 6px 0 6px 12px; }\n#reports { background: white; border: 1px solid #e0e5f0; border-radius: 16px; padding: 6px 24px; }\narticle { display: grid; grid-template-columns: 2.3fr 1.3fr 1fr auto; align-items: center; padding: 19px 0; gap: 15px; }\narticle + article { border-top: 1px solid #e6eaf4; }\nh3 { font-size: 16px; letter-spacing: -.22px; }\nb,time { font-size: 14px; font-weight: 600; }\narticle p, footer { font-size: 14px; color: #56627a; margin-top: 3px; }\ncode { font-weight: 700; font-size: 14px; border-radius: 6px; padding: 5px 10px; background: #eaf0ff; color: #2347c3; }\nfooter { padding: 24px 0; text-align: center; }\n@media (max-width: 830px) {\n  .art { display: none; }\n  form { grid-template-columns: 1fr 1fr; }\n  .hero { padding: 24px; }\n}\n@media (max-width: 620px) {\n  header { padding: 14px 0; }\n  .subtitle { display: none; }\n  form { grid-template-columns: 1fr; gap: 10px; }\n  input, select, .go { height: 42px; }\n  .hero { padding: 21px; }\n  .hero p { margin-bottom: 14px; font-size: 14px; }\n  .bar { margin: 17px 0 10px; }\n  #reports { padding: 3px 15px; }\n  article { grid-template-columns: 1fr 1fr; gap: 12px 6px; }\n  article div:first-child { grid-column: 1/3; }\n  article code { grid-row: 1; grid-column: 2; justify-self: end; align-self: start; }\n  article div:first-child { grid-row: 1; }\n  article p { font-size: 13px; }\n}\n\n/* Account screens */\n[hidden] { display: none !important; }\n.entry { display: grid; grid-template-columns: 1fr 1fr; max-width: 916px; min-height: 535px; margin: clamp(16px,6vh,70px) auto 36px; border-radius: 25px; overflow: hidden; background: white; box-shadow: 0 14px 42px #172c6a0d; }\n.intro { display: flex; flex-direction: column; justify-content: center; background: #234bdd; color: white; padding: 46px; }\n.intro svg { width: 96%; margin: 0 auto 38px; }\n.intro h1 { font-size: clamp(32px,4vw,41px); }\n.intro p { color: #e7edff; margin-top: 12px; max-width: 330px; line-height: 1.55; }\n.account { padding: 44px 48px; align-self: center; }\n.account h2 { font-size: 29px; letter-spacing: -1px; }\n.hint, .switch { font-size: 14px; color: #53627b; }\n.hint { margin-top: 4px; }\n#credentials { display: flex; flex-direction: column; align-items: stretch; gap: 16px; margin-top: 28px; }\n#credentials input { border: 1px solid #cbd4e4; font-size: 16px; }\n#credentials input:focus-visible { outline: 2px solid #234bdd; }\n#credentials .go { background: #234bdd; color: white; }\n#credentials .go:hover { background: #173bbf; }\n#credentials button:disabled { opacity: .65; }\n#message { color: #146043; font-size: 14px; }\n#message.error { color: #a72131; }\n#message:empty { display: none; }\n.switch { text-align: center; margin: 22px 0 0; }\n#switch, #logout { color: #2347c3; font-size: 14px; font-weight: 650; background: transparent; padding: 4px; }\n#switch:hover, #logout:hover { text-decoration: underline; }\n#student { color: #53627b; font-size: 14px; margin-left: auto; max-width: 160px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }\n#api { margin-left: 0; order: 1; }\n#logout { order: 2; }\n@media (max-width: 800px) {\n  .entry { display: block; height: auto; min-height: 0; max-width: 510px; margin-top: 4px; }\n  .account { padding: 26px; }\n  .intro { position: relative; padding: 28px 21px; }\n  .intro h1 { font-size: 25px; }\n  .intro svg { width: 84px; position: absolute; right: 8px; top: 17px; }\n  .intro p, .search-header .subtitle, #student { display: none; }\n  .search-header { gap: 8px; }\n  #api { margin-left: auto; font-size: 12px; }\n  .search-header .logo { font-size: 23px; }\n}\n@media (max-width: 375px) {\n  .intro svg, #api svg { display: none; }\n  .search-header { flex-wrap: wrap; }\n}\n\n/* Report list and editor */\n.primary, .cancel { padding: 11px 18px; border-radius: 10px; font-weight: 650; font-size: 15px; }\n.primary { color: white; background: #234bdd; }\n.primary:hover { background: #1339bd; }\nbutton:disabled { opacity: .55; cursor: wait; }\n#new { margin-left: 0; }\n#logout { order: 0; }\nnav { display: flex; gap: 10px; margin-top: 24px; border-bottom: 1px solid #d8dfec; }\nnav button { background: transparent; font-size: 15px; font-weight: 620; color: #54617b; padding: 11px 15px; border-radius: 0; border-bottom: 3px solid transparent; }\nnav button:hover { color: #2044ce; }\nnav button[aria-pressed=true] { border-color: #234bdd; color: #234bdd; }\n.bar { margin: 16px 0 13px; }\n#total { font-size: 18px; }\n#notice:not(:empty) { margin-top: 16px; color: #116149; font-size: 14px; }\n#reports.empty { padding: 42px 18px; color: #526079; text-align: center; }\narticle { grid-template-columns: minmax(0,2.4fr) 1.25fr 1.05fr 88px; }\narticle code { justify-self: end; font-size: 13px; padding: 4px 7px; }\n.summary, #delete-detail { overflow-wrap: anywhere; }\n.labels { display: flex; gap: 10px; font-size: 12px; align-items: center; margin-bottom: 7px; }\n.type { font-weight: 700; border-radius: 5px; color: #116149; background: #ddf6ed; padding: 2px 8px; }\n.type.lost { background: #fff1d3; color: #8a4908; }\n.source { color: #626e87; }\n.actions { display: flex; grid-column: 1/-1; gap: 12px; }\n.actions button { font-size: 14px; font-weight: 650; padding: 6px 15px; color: #2044c3; background: #eaf0ff; }\n.actions .delete { color: #a92135; background: #fff0f2; }\ndialog { color: #14223f; width: min(520px,94vw); padding: 28px; border: 0; border-radius: 21px; box-shadow: 0 20px 60px #0b1d4726; max-height: 93dvh; }\ndialog::backdrop { background: #0d1e4b80; }\ndialog h2 { font-size: 25px; }\ndialog form { grid-template-columns: 1fr 1fr; margin-top: 18px; gap: 14px; }\ndialog label { min-width: 0; }\n.wide { grid-column: 1/-1; }\ndialog input:not([type=radio]), dialog select, textarea { border: 1px solid #c6cfe2; border-radius: 8px; height: 42px; min-width: 0; }\ntextarea { display: block; font: 400 15px/1.4 system-ui,sans-serif; height: 78px; resize: vertical; width: 100%; margin-top: 6px; padding: 10px 13px; }\nfieldset { display: flex; gap: 18px; border: none; padding: 0; margin: 0; }\nlegend { font-size: 13px; font-weight: 600; margin-bottom: 7px; padding: 0; }\nfieldset label { display: flex; align-items: center; gap: 7px; font-size: 14px; cursor: pointer; }\ninput[type=radio] { width: 16px; height: 16px; padding: 0; margin: 0; accent-color: #234bdd; }\n.controls { display: flex; gap: 10px; justify-content: flex-end; margin-top: 4px; }\n.cancel { background: #edf1f9; }\n.problem { color: #a72131; font-size: 14px; }\n.problem:empty { display: none; }\n#confirm .controls { margin-top: 22px; }\n#remove { background: #b12339; }\n@media(max-width:800px) {\n  #new { font-size: 14px; padding: 10px 12px; }\n  #logout { margin-left: auto; }\n}\n@media(max-width:620px) {\n  article { grid-template-columns: minmax(0,1fr) minmax(0,1fr); }\n  .labels { padding-right: 80px; min-height: 27px; }\n  nav { gap: 0; justify-content: space-between; margin-top: 14px; }\n  nav button { padding: 10px 6px; font-size: 14px; }\n  dialog { padding: 20px; }\n  dialog form { gap: 11px; }\n  dialog select { padding: 0 6px; font-size: 14px; }\n}\n@media(max-width:410px) {\n  dialog form { grid-template-columns: minmax(0,1fr); }\n  fieldset { gap: 10px; }\n  fieldset label { font-size: 13px; }\n  .search-header { gap: 4px; }\n  .search-header .logo { font-size: 21px; }\n  .search-header svg { width: 24px; }\n  nav button { font-size: 13px; }\n}\n\n/* Photo previews, ownership claims and the campus desk */\nnav, .labels, .controls { flex-wrap:wrap; }\n#report-form input[type=file] { padding: 7px; height: auto; font-size:14px; }\n#report-form input[type=checkbox] { width:17px; height:17px; margin:0; }\n.remove-photo { display:flex; gap:8px; align-items:center; }\n.thumbnail { display:block; float:left; margin:0 15px 6px 0; }\n.thumbnail img { display:block; width:82px; height:82px; object-fit:cover; border-radius:12px; border:1px solid #d9dfeb; }\n.badge { display:inline-flex; background:#fff1d3; color:#795100; padding:4px 8px; border-radius:6px; font-size:12px; font-weight:700; }\n.APPROVED { background:#e1edff; color:#2044c3; }\n.REJECTED { background:#ffedef; color:#932239; }\n.RETURNED { background:#ddf6ed; color:#116149; }\n.actions .primary { background:#234bdd; color:white; padding:9px 14px; }\n#desk { margin:20px 0; padding:26px; background:#234bdd; color:white; border-radius:18px; }\n#desk h1 { font-size:34px; letter-spacing:-1px; }\n#desk-info { color:#edf2ff; font-size:14px; margin-top:12px; }\n.desk-head,.claim-heading { display:flex; align-items:center; gap:12px; flex-wrap:wrap; }\n#csv { padding:10px 14px; background:#ffda64; border-radius:9px; color:#15223d; }\n#stats { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; }\n#stats div { margin-top:18px; padding:12px; border-radius:10px; background:#ffffff20; }\n#stats strong { display:block; font-size:25px; }\n#stats span { font-size:14px; }\n.claim-card { padding:20px 0; overflow-wrap:anywhere; }\n.claim-card+.claim-card { border-top:1px solid #dee4f1; }\n.claim-heading { margin-bottom:12px; }\n.claim-heading>div { flex:1; min-width:130px; }\n.claim-heading .thumbnail { margin:0; }\n.proof { padding:14px; background:#f3f6fb; border-radius:10px; margin:16px 0; }\n#claim-title { overflow-wrap:anywhere; }\n#claim-form { margin-top:16px; }\n@media(max-width:620px) {\n  #stats { grid-template-columns:repeat(2, 1fr); margin-top:14px; }\n  #stats div { margin:0; }\n  #csv { margin-left:0; }\n  #desk { padding:18px; }\n  #desk h1 { font-size:26px; }\n  nav { justify-content:start; gap:2px; }\n  .summary .thumbnail { float:none; width:max-content; }\n  .labels { padding-right:0; }\n  article code { grid-row:2; grid-column:1/-1; justify-self:start; }\n  .claim-heading .thumbnail img { width:60px; height:60px; }\n}\n\n/* The portal choice only selects a sign-in form. Server roles control every action. */\n.portal { display:flex; gap:4px; padding:4px; border-radius:13px; background:#eff2fb; margin-bottom:24px; }\n.portal button { flex:1; background:none; color:#53627b; font-size:15px; font-weight:650; padding:11px 6px; }\n.portal button[aria-pressed=true] { background:white; color:#2347c3; box-shadow:0 2px 7px #1b33751a; }\n#desk { position:relative; padding:28px 32px; margin:6px 0 14px; border-radius:22px; }\n#desk .art { width:208px; top:3px; right:32px; }\n.professor #desk { background:#152e70; }\n.professor #desk .art { display:none; }\n#desk-info { margin-top:6px; }\n#stats { gap:12px; }\n#stats div { border:1px solid #ffffff29; padding:12px 17px; }\n#stats strong { line-height:1.2; margin-bottom:4px; font-weight:720; }\n#stats span { color:#f2f6ff; }\nnav { gap:4px; margin-top:8px; }\nnav button { padding:13px 15px; }\nnav .unread { color:#2044c3; }\nnav .unread:before,.fresh h3:before { display:inline-block; content:''; background:#ed8c1f; border-radius:50%; width:8px; height:8px; margin-right:6px; }\n.hero { background:none; color:inherit; padding:19px 0 4px; }\n.hero input,.hero select { border:1px solid #d5dcea; min-width:0; }\n.hero label { min-width:0; }\n.hero :focus-visible { outline-color:#234bdd; }\n#refresh,#read,#samples { font-size:14px; font-weight:650; color:#2347c3; background:transparent; padding:6px; }\n#refresh { margin-left:auto; }\n#clear { margin-left:6px; }\n.bar { flex-wrap:wrap; }\n#clear:not([hidden]) { border-left:1px solid #cfd7e8; border-radius:0; }\n.timeline { grid-column:1/-1; font-size:13px; color:#4a5977; overflow-wrap:anywhere; }\n.timeline summary { cursor:pointer; font-weight:600; color:#2347c3; width:fit-content; padding:4px 0; }\n.timeline p { border-left:2px solid #bacaf9; padding-left:12px; margin:7px 0; }\n.review-note,.match-note { font-size:14px; color:#314976; margin:9px 0; overflow-wrap:anywhere; }\n.match-note { color:#116149; }\n.alert { display:flex; gap:12px; align-items:center; justify-content:space-between; }\n.alert button { flex-shrink:0; font-size:14px; }\n.actions { flex-wrap:wrap; }\n.actions .delete { padding:10px 16px; }\n.reason { display:block; margin:20px 0 12px; }\n#decision .controls { margin-top:15px; }\ndialog { overflow-wrap:anywhere; }\n#decision textarea { height:100px; }\n.claim-card .timeline { margin-top:8px; }\narticle { grid-template-columns:minmax(0,2.4fr) 1.1fr 1fr auto; }\narticle .labels { gap:7px; }\n@media(max-width:830px) {\n  #filters { grid-template-columns:repeat(2,minmax(0,1fr)); }\n  nav button { padding:11px 9px; }\n  #desk { padding:22px; }\n  #stats div { padding:10px; }\n  #stats span { font-size:13px; }\n}\n@media(max-width:620px) {\n  #desk { padding:19px; border-radius:17px; }\n  #desk h1 { font-size:24px; }\n  #stats { gap:8px; }\n  #stats strong { font-size:21px; margin:0; }\n  #stats div { padding:9px 11px; }\n  #stats span { font-size:12px; }\n  nav { gap:2px; }\n  nav button { font-size:14px; padding:9px 7px; }\n  .hero { padding:13px 0 0; }\n  #filters { gap:8px; }\n  #filters input,#filters select { padding:0 9px; font-size:14px; }\n  #filters label:first-child, #filters .go { grid-column:1/-1; }\n  article { grid-template-columns:minmax(0,1fr) minmax(0,1fr); }\n  article div:first-child { grid-column:1/-1; }\n  .actions { gap:8px; }\n  .summary .thumbnail { float:right; margin:0 0 8px 8px; }\n  .summary .thumbnail img { width:65px; height:65px; }\n  .alert { align-items:start; flex-direction:column; }\n  .portal { margin-bottom:16px; }\n  .account { padding:22px; }\n  .account h2 { font-size:25px; }\n  .intro svg { width:67px; }\n  .intro h1 { font-size:22px; }\n  #credentials { margin-top:18px; }\n  #total { font-size:16px; }\n  #refresh,#clear,#read { font-size:13px; padding:6px; }\n  #csv { padding:7px 10px; }\n  #desk-info { font-size:13px; }\n  #report-form fieldset { flex-wrap:wrap; }\n  dialog { max-height:90dvh; }\n}\n\n#recover .controls { margin-top:18px; }\n.RECOVERED { background:#ddf6ed; color:#116149; }\n\n#join{display:grid;grid-template-columns:1fr;gap:18px;margin:0 0 24px}\n#room,#link{border:1px solid #cad4ee}\n#staff button,.login{display:block;margin:20px 0;text-align:center}\n.local{font-size:14px;color:#56627a;margin-top:22px}\n#invite{display:flex;align-items:end;gap:12px;margin:0 0 20px;flex-wrap:wrap}\n#invite label{flex:1;min-width:220px}\n#invite a{padding:13px 0}\n#invite button{min-height:48px}\n#message{margin-top:14px}\n.search-header{flex-wrap:wrap}\n.search-header #student{margin-left:0}\n@media(max-width:600px){.search-header a{order:2;font-size:14px;margin:4px 0 0;width:100%}}\n.providers{display:grid;gap:10px;margin-top:24px}\n.provider,.account #use-email,.account #done{display:flex;align-items:center;justify-content:center;width:100%;min-height:47px;font-size:15px;font-weight:600;gap:10px;border-radius:10px}\n.provider{color:#172444;border:1px solid #ccd6e6;background:white}\n.provider svg{height:20px;width:20px}\n.provider:hover{background:#f6f8ff;border-color:#94a9da;text-decoration:none}\n.divide{display:flex;align-items:center;gap:12px;color:#61708b;font-size:13px;margin:14px 0}\n.divide:before,.divide:after{content:\"\";height:1px;flex:1;background:#e0e5ef}\n.text-action{background:none;padding:3px;color:#2347c3;font-weight:600;font-size:14px}\n.text-action:hover{text-decoration:underline}\n.account .local{font-size:13px;line-height:1.55}\n.account .switch{margin-top:13px}\n#verify button{margin:15px 10px 0 0}\n.who{font-size:14px;overflow-wrap:anywhere;margin:0 0 15px}\n@media(max-width:470px){.account{padding:24px 20px}.account h2{font-size:25px}.intro h1{font-size:22px}}\n"
const appHTML="<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>FindIt | Campus lost and found</title>\n  <link rel=\"stylesheet\" href=\"/style.css\">\n  <link rel=\"icon\" href=\"data:,\">\n  <script src=\"/search.js\" defer></script>\n</head>\n<body>\n  <header class=\"search-header\">\n    <div class=\"logo\">\n      <svg viewBox=\"0 0 36 40\" width=\"31\" height=\"35\" aria-hidden=\"true\">\n        <path fill=\"#234bdd\" d=\"M18 39Q1 25 1 17A17 17 0 1 1 35 17Q35 25 18 39Z\"/>\n        <path d=\"m11 17 5 5 9-10\" fill=\"none\" stroke=\"white\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n      </svg>\n      FindIt\n    </div>\n    <span class=\"subtitle\">Campus lost &amp; found</span>\n    <a href=\"/\">Classrooms</a><span id=\"student\"></span>\n    <button id=\"logout\" type=\"button\">Sign out</button>\n    <button type=\"button\" id=\"new\" class=\"primary\" hidden disabled>+ Report item</button>\n  </header>\n  <main hidden><!--share-->\n    <section id=\"desk\">\n      <svg class=\"art\" viewBox=\"0 0 280 120\" aria-hidden=\"true\">\n        <g fill=\"none\" stroke=\"#a4c6ff\" stroke-width=\"2.4\" stroke-dasharray=\"5 6\">\n          <path d=\"M2 72C32 113 142 46 83 31C41 21 64 95 163 75S226 55 279 91\"/>\n        </g>\n        <g fill=\"none\" transform=\"rotate(-15 158 55)\" stroke-linecap=\"round\">\n          <path d=\"M185 82l39 37\" stroke=\"#132c89\" stroke-width=\"21\"/>\n          <path d=\"M185 78l39 37\" stroke=\"#ffc94b\" stroke-width=\"17\"/>\n          <circle cx=\"154\" cy=\"50\" r=\"39\" fill=\"#4168ed\" stroke=\"#fff\" stroke-width=\"9\"/>\n          <path d=\"M132 49q1-17 19-21\" stroke=\"#99caff\" stroke-width=\"5\"/>\n        </g>\n        <path d=\"M94 67l4 12 12 4-12 4-4 12-4-12-12-4 12-4zm134-52 4 13 12 4-12 4-4 13-4-13-12-4 12-4z\" fill=\"#ffdb63\"/>\n      </svg>\n      <div class=\"desk-head\"><h1 id=\"desk-title\">Student dashboard</h1>\n        <a id=\"csv\" href=\"./api/admin/reports.csv\" download hidden>Download CSV</a>\n      </div>\n      <p id=\"desk-info\"></p>\n      <div id=\"stats\"></div>\n    </section>\n    <nav aria-label=\"Report filters\">\n      <button type=\"button\" data-view=\"review\" hidden>Review reports</button>\n      <button type=\"button\" data-view=\"all\" aria-pressed=\"true\">All items</button>\n      <button type=\"button\" data-view=\"LOST\" aria-pressed=\"false\">Lost</button>\n      <button type=\"button\" data-view=\"FOUND\" aria-pressed=\"false\">Found</button>\n      <button type=\"button\" data-view=\"mine\" aria-pressed=\"false\">My reports</button>\n      <button type=\"button\" data-view=\"claims\" aria-pressed=\"false\">My claims</button>\n      <button type=\"button\" data-view=\"matches\">Matches</button>\n      <button type=\"button\" data-view=\"alerts\">Notifications</button>\n    </nav>\n    <section class=\"hero\">\n      <form id=\"filters\">\n        <label>Item or keyword\n          <input type=\"search\" name=\"q\" placeholder=\"Search title or description\" maxlength=\"80\" autocomplete=\"off\">\n        </label>\n        <label>Location<select name=\"locationId\"><option value=\"\">All locations</option></select></label>\n        <label>Category<select name=\"categoryId\"><option value=\"\">All categories</option></select></label>\n        <button class=\"go\" type=\"submit\">Search</button>\n      </form>\n    </section>\n    <p id=\"notice\" role=\"status\"></p>\n    <div class=\"bar\">\n      <h2 id=\"total\" aria-live=\"polite\">Loading items\u2026</h2>\n      <button type=\"button\" id=\"refresh\">Refresh</button>\n      <button type=\"button\" id=\"read\" hidden>Mark all read</button>\n      <button id=\"clear\" type=\"button\">Clear filters</button>\n    </div>\n    <div id=\"reports\"></div>\n    <template id=\"item\">\n      <article>\n        <div class=\"summary\">\n          <div class=\"labels\"><span class=\"type\"></span><span class=\"source\"></span></div>\n          <h3></h3><p class=\"description\"></p>\n        </div>\n        <div><b class=\"location\"></b><p class=\"building\"></p></div>\n        <div><time></time><p class=\"category\"></p></div>\n        <code></code>\n        <div class=\"actions\" hidden>\n          <button type=\"button\" class=\"edit\">Edit</button>\n          <button type=\"button\" class=\"delete\">Delete</button>\n        </div>\n      </article>\n    </template>\n    <footer>FindIt \u00b7 Campus lost and found &nbsp; <button id=\"samples\" type=\"button\">Show sample items</button> &nbsp; <a href=\"./api/reports\" target=\"_blank\" rel=\"noopener\" id=\"api\">View API response <svg width=\"12\" height=\"12\" viewBox=\"0 0 12 12\" aria-hidden=\"true\"><path d=\"M1 11 11 1 M2 1h9v9\" stroke=\"currentColor\" stroke-width=\"1.6\" fill=\"none\"/></svg></a></footer>\n  </main>\n\n  <dialog id=\"editor\" aria-labelledby=\"editor-title\">\n    <h2 id=\"editor-title\">Report an item</h2>\n    <p class=\"hint\">A professor reviews new reports and edits before publication. Keep contact details and proof of ownership private.</p>\n    <form id=\"report-form\">\n      <fieldset class=\"wide\">\n        <legend>What happened?</legend>\n        <label><input type=\"radio\" name=\"type\" value=\"LOST\" checked> I lost an item</label>\n        <label><input type=\"radio\" name=\"type\" value=\"FOUND\"> I found an item</label>\n      </fieldset>\n      <label class=\"wide\">Item name\n        <input name=\"title\" required maxlength=\"80\" placeholder=\"Black water bottle\">\n      </label>\n      <label>Category<select required name=\"categoryId\"><option value=\"\">Choose category</option></select></label>\n      <label>Location<select required name=\"locationId\"><option value=\"\">Choose location</option></select></label>\n      <label class=\"wide\">Date lost or found<input required type=\"date\" name=\"eventDate\"></label>\n      <label class=\"wide\">Description\n        <textarea name=\"description\" required maxlength=\"400\" rows=\"3\" placeholder=\"Describe the item in a few words.\"></textarea>\n      </label>\n      <label class=\"wide\">Optional photo \u00b7 JPEG or PNG, up to 5 MB\n        <input type=\"file\" name=\"photo\" accept=\"image/png,image/jpeg\">\n      </label>\n      <label class=\"wide remove-photo\" hidden><input type=\"checkbox\" name=\"removePhoto\" value=\"yes\"> Remove existing photo</label>\n      <p class=\"wide problem\"  role=\"alert\"></p>\n      <div class=\"wide controls\">\n        <button type=\"button\" class=\"cancel\">Cancel</button>\n        <button type=\"submit\" id=\"save\" class=\"primary\">Post report</button>\n      </div>\n    </form>\n  </dialog>\n  <dialog id=\"confirm\" aria-labelledby=\"confirm-title\">\n    <h2 id=\"confirm-title\">Delete this report?</h2>\n    <p class=\"hint\" id=\"delete-detail\"></p>\n    <p class=\"problem\" role=\"alert\"></p>\n    <div class=\"controls\">\n      <button type=\"button\" class=\"cancel\" autofocus>Cancel</button>\n      <button type=\"button\" class=\"primary\" id=\"remove\">Delete report</button>\n    </div>\n  </dialog>\n  <dialog id=\"claim-box\" aria-labelledby=\"claim-title\">\n    <h2 id=\"claim-title\">Claim an item</h2>\n    <p class=\"hint\">Describe a detail missing from the public report. Only professors can read your answer. Leave out passwords and ID numbers.</p>\n    <form id=\"claim-form\">\n      <label class=\"wide\">Private ownership detail\n        <textarea name=\"proof\" required minlength=\"5\" maxlength=\"400\" placeholder=\"Describe a hidden mark or something inside.\"></textarea>\n      </label>\n      <p class=\"wide problem\" role=\"alert\"></p>\n      <div class=\"wide controls\">\n        <button type=\"button\" class=\"cancel\">Cancel</button>\n        <button type=\"submit\" class=\"primary\">Submit claim</button>\n      </div>\n    </form>\n  </dialog>\n  <dialog id=\"decision\" aria-labelledby=\"decision-title\">\n    <h2 id=\"decision-title\"></h2><p id=\"decision-text\" class=\"hint\"></p>\n    <label class=\"reason\">Reason for the student\n      <textarea name=\"reason\" required minlength=\"3\" maxlength=\"300\" placeholder=\"Explain your decision without revealing private details.\"></textarea>\n    </label>\n    <p class=\"problem\" role=\"alert\"></p>\n    <div class=\"controls\">\n      <button type=\"button\" class=\"cancel\" autofocus>Cancel</button>\n      <button class=\"primary\" id=\"decide\" type=\"button\">Confirm</button>\n    </div>\n  </dialog>\n  <dialog id=\"recover\" aria-labelledby=\"recover-title\">\n    <h2 id=\"recover-title\">Got your item back?</h2>\n    <p id=\"recover-text\" class=\"hint\"></p><p class=\"problem\" role=\"alert\"></p>\n    <div class=\"controls\">\n      <button type=\"button\" class=\"cancel\" autofocus>Cancel</button>\n      <button type=\"button\" class=\"primary\" id=\"recovered\">Confirm recovery</button>\n    </div>\n  </dialog>\n<script src=\"/portal.js\"></script></body>\n</html>\n"
const appScript="const select = selector => document.querySelector(selector)\nconst filters = select('#filters')\nconst results = select('#reports')\nconst editor = select('#editor')\nconst form = select('#report-form')\nconst confirmDelete = select('#confirm')\nlet view = 'all'\nlet editingId, deletingId\nlet latestSearch = 0\nlet isProfessor = false\nlet claimTarget, dashboard, latestSummary = 0\nlet samples = false\n\nasync function request(url, method = 'GET', data) {\n  const options = { method }\n  if (data instanceof FormData) options.body = data\n  else if (data) {\n    options.headers = { 'Content-Type': 'application/json' }\n    options.body = JSON.stringify(data)\n  }\n  const response = await (window.findItFetch||fetch)(url, options)\n  if (response.status === 401) {\n    window.location.reload()\n    throw new Error('Sign in again.')\n  }\n  if (response.status === 204) return\n  const body = await response.json()\n  if (!response.ok) throw new Error(body.error || 'Try again.')\n  return body\n}\n\nfunction loadChoices(options) {\n  for (const target of [filters, form]) {\n    for (const place of options.locations) {\n      target.elements.locationId.add(new Option(place.name, place.id))\n    }\n    for (const category of options.categories) {\n      target.elements.categoryId.add(new Option(category.name, category.id))\n    }\n  }\n}\n\nfunction renderItem(report,pair=null) {\n  const row = select('#item').content.cloneNode(true)\n  const type = row.querySelector('.type')\n  type.textContent = report.type === 'FOUND' ? 'Found' : 'Lost'\n  type.classList.toggle('lost', report.type === 'LOST')\n  row.querySelector('.source').textContent = report.sample ? 'Sample' : report.mine ? 'Your report' : ''\n  row.querySelector('h3').textContent = report.title\n  row.querySelector('.description').textContent = report.description\n  row.querySelector('.location').textContent = report.location\n  row.querySelector('.building').textContent = report.building\n  row.querySelector('.category').textContent = report.category\n  row.querySelector('code').textContent = report.code\n  const date = new Date(report.eventDate + 'T00:00:00')\n  row.querySelector('time').textContent = date.toLocaleDateString('en-GB', { dateStyle: 'medium' })\n  if (report.hasPhoto) row.querySelector('.summary').prepend(thumbnail(report.id,report.title))\n  if (report.review && (report.mine || isProfessor)) {\n    const state = badge(report.review)\n    state.textContent = {PENDING:'In review',REJECTED:'Rejected',APPROVED:'Published'}[report.review]\n    row.querySelector('.labels').append(state)\n  }\n  if (pair) row.querySelector('.summary').append(element('p','Matches '+pair.forTitle+' ('+pair.forCode+') \u00b7 '+pair.clues,'match-note'))\n  if (report.reason) row.querySelector('.summary').append(element('p','Review \u00b7 '+report.reason,'review-note'))\n  if (report.status !== 'OPEN') row.querySelector('.labels').append(badge(report.status))\n  if (report.type === 'FOUND' && report.review === 'APPROVED' && !report.sample && !isProfessor && !report.mine && report.status === 'OPEN') {\n    const button = control('Claim item', () => {\n      claimTarget = report.id\n      select('#claim-title').textContent = 'Claim ' + report.title\n      select('#claim-form').reset()\n      select('#claim-box .problem').textContent = ''\n      select('#claim-box').showModal()\n    })\n    const actions = row.querySelector('.actions')\n    actions.hidden = false\n    actions.replaceChildren(button)\n  }\n  if (report.mine && report.status === 'OPEN') {\n    row.querySelector('.actions').hidden = false\n    row.querySelector('.edit').onclick = () => openForm(report)\n    row.querySelector('.delete').hidden = !report.canDelete\n    row.querySelector('.delete').onclick = () => {\n      deletingId = report.id\n      select('#delete-detail').textContent = report.title + ' will be removed permanently.'\n      select('#confirm .problem').textContent = ''\n      confirmDelete.showModal()\n    }\n  }\n  if (report.mine && report.type==='LOST' && report.status==='OPEN' && report.review==='APPROVED') {\n    const button = control('Mark recovered',()=>{\n      const box=select('#recover')\n      select('#recover-text').textContent='Close '+report.title+' ('+report.code+') after you get it back. This stops match suggestions for it.'\n      select('#recover .problem').textContent=''\n      select('#recovered').onclick=()=>submit(box,()=>request('./api/reports/'+report.id+'/recover','PATCH',{rev:report.rev}),'Report closed as recovered.')\n      box.showModal()\n    })\n    row.querySelector('.actions').append(button)\n  }\n  if (isProfessor && report.review === 'PENDING') {\n    const actions = row.querySelector('.actions')\n    actions.hidden = false\n    const reject = control('Reject report',()=>decide(report,'REJECT',true))\n    reject.className = 'delete'\n    actions.replaceChildren(control('Approve report',()=>decide(report,'APPROVE',true)),reject)\n  }\n  if (report.history?.length) row.querySelector('article').append(timeline(report.history))\n  results.append(row)\n}\n\nfunction timestamp(at) {\n  return new Date(at).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})\n}\n\nfunction timeline(events) {\n  const box=element('details','','timeline')\n  box.append(element('summary','History ('+events.length+')'))\n  for (const e of events) box.append(element('p',timestamp(e.at)+' \u00b7 '+e.action+(e.reason ? ' \u2014 '+e.reason : '')))\n  return box\n}\n\nconst refreshWarning = 'Cannot refresh. Check the server.'\nasync function summary() {\n  const key = ++latestSummary\n  const data = await request('./api/dashboard')\n  if (key!==latestSummary) return\n  if (select('#notice').textContent === refreshWarning) select('#notice').textContent = ''\n  dashboard = data\n  const stats=select('#stats')\n  stats.replaceChildren()\n  for (const [label,value] of Object.entries(data.stats)) {\n    const node=element('div','')\n    node.append(element('strong',value),element('span',label))\n    stats.append(node)\n  }\n  const unread=data.alerts.filter(a=>a.at>data.readAt).length\n  select('[data-view=alerts]').textContent='Notifications'+(unread?' ('+unread+')':'')\n  select('[data-view=alerts]').classList.toggle('unread',!!unread)\n  if (isProfessor) select('[data-view=review]').textContent='Review reports'+(data.pending?' ('+data.pending+')':'')\n  if (view==='alerts') showAlerts()\n}\n\nfunction showAlerts() {\n  const {alerts,readAt}=dashboard\n  resetList(alerts.length,'notification','No updates yet. New activity will appear here.')\n  select('#read').hidden=!alerts.some(a=>a.at>readAt)\n  for (const a of alerts) {\n    const card=element('section','','claim-card alert')\n    const details=element('div','')\n    details.append(element('h3',a.message+' \u00b7 '+a.title),element('p',a.code+' \u00b7 '+timestamp(a.at),'hint'))\n    if (a.reason) details.append(element('p',a.reason,'review-note'))\n    if (a.at>readAt) card.classList.add('fresh')\n    const target = a.target==='review' && !['Report submitted','Report edited and resubmitted'].includes(a.message) ? 'all' : a.target\n    const button=control('View '+({all:'items',review:'reports',mine:'my reports',claims:'claims',matches:'matches'}[target]),()=>chooseView(target))\n    button.className='cancel'\n    card.append(details,button)\n    results.append(card)\n  }\n}\n\nfunction resetList(count,noun,empty) {\n  select('#total').textContent=count+' '+(count===1?noun:noun==='match'?'matches':noun+'s')\n  results.replaceChildren()\n  results.classList.toggle('empty',!count)\n  if (!count) results.textContent=empty\n}\n\nasync function showReports() {\n  const current=++latestSearch\n  results.replaceChildren()\n  select('#total').textContent='Loading\u2026'\n  const search=['all','LOST','FOUND','mine'].includes(view)\n  select('.hero').hidden=!search\n  select('#clear').hidden=!search\n  select('#read').hidden=true\n  select('#api').hidden=!search\n  select('#samples').hidden=isProfessor || !['all','FOUND'].includes(view)\n  select('#samples').textContent=samples?'Hide sample items':'Show sample items'\n  await summary()\n  if (current!==latestSearch || view==='alerts') return\n  if (view==='claims') return showClaims(current)\n  const params=new URLSearchParams(new FormData(filters))\n  if (view==='mine') params.set('mine','true')\n  if (['LOST','FOUND'].includes(view)) params.set('type',view)\n  params.set('samples',String(samples && !isProfessor && ['all','FOUND'].includes(view)))\n  const url='./api/reports?'+params\n  const data=await request(url)\n  if (current!==latestSearch) return\n  select('#api').href=url\n  if (view==='matches') {\n    const pairs=dashboard.matches.map(pair=>[data.reports.find(r=>r.id===pair.id),pair])\n      .filter(([r])=>r && r.review==='APPROVED' && r.status==='OPEN')\n    resetList(pairs.length,'match','No suggestions yet. FindIt compares approved lost and found reports from different students.')\n    for (const [item,pair] of pairs) renderItem(item,pair)\n    return\n  }\n  const rows=view==='review' ? data.reports.filter(r=>r.review==='PENDING') : data.reports\n  let empty='No matches. Try a different search or clear the filters.'\n  if (view==='review') empty='All caught up. New and edited student reports will appear here.'\n  else if (!params.get('q') && !params.get('locationId') && !params.get('categoryId')) {\n    empty=isProfessor ? 'No reports in this section.' : 'No items here yet. Choose \u201c+ Report item\u201d to add one.'\n  }\n  resetList(rows.length,'report',empty)\n  for (const row of rows) renderItem(row)\n}\n\nselect('#samples').onclick=()=>{ samples=!samples; showReports().catch(showError) }\nselect('#refresh').onclick=()=>showReports().catch(showError)\nselect('#read').onclick=async()=>{\n  try {\n    await request('./api/dashboard/read','PATCH',{at:dashboard.alerts[0].at})\n    await summary()\n  } catch (e) {showError(e)}\n}\n\nfunction showError(error) {\n  select('main').hidden = false\n  select('#total').textContent = 'Could not load reports'\n  results.textContent = error.message\n}\n\nfunction chooseView(next, message = '') {\n  view = next\n  filters.reset()\n  select('#notice').textContent = message\n  for (const button of document.querySelectorAll('nav button')) {\n    button.setAttribute('aria-pressed', String(button.dataset.view === view))\n  }\n  showReports().catch(showError)\n}\nfor (const button of document.querySelectorAll('nav button')) {\n  button.onclick = () => chooseView(button.dataset.view)\n}\nfilters.onsubmit = event => {\n  event.preventDefault()\n  select('#notice').textContent = ''\n  showReports().catch(showError)\n}\nselect('#clear').onclick = () => chooseView(view)\n\n// One form handles both creation and editing.\nfunction openForm(report) {\n  editingId = report?.id\n  form.reset()\n  select('#editor-title').textContent = report ? 'Edit report' : 'Report an item'\n  select('#save').textContent = report ? 'Save changes' : 'Post report'\n  select('#editor .problem').textContent = ''\n  const today = new Date().toLocaleDateString('sv-SE')\n  select('.remove-photo').hidden = !report?.hasPhoto\n  form.elements.eventDate.max = today\n  form.elements.eventDate.value = today\n  form.elements.type.value = view === 'FOUND' ? 'FOUND' : 'LOST'\n  if (report) {\n    for (const key of ['type','title','description','categoryId','locationId','eventDate']) {\n      form.elements[key].value = report[key]\n    }\n  }\n  editor.showModal()\n  form.elements.title.focus()\n}\nselect('#new').onclick = () => openForm()\nfor (const dialog of document.querySelectorAll('dialog')) {\n  dialog.querySelector('.cancel').onclick = () => dialog.close()\n  dialog.oncancel = event => { if (dialog.querySelector('.primary').disabled) event.preventDefault() }\n}\n\nasync function submit(dialog, action, message, destination = 'mine') {\n  const buttons = dialog.querySelectorAll('button')\n  buttons.forEach(button => { button.disabled = true })\n  try {\n    await action()\n    dialog.close()\n    chooseView(destination, message)\n  } catch (error) {\n    dialog.querySelector('.problem').textContent = error.message\n  } finally {\n    buttons.forEach(button => { button.disabled = false })\n  }\n}\n\nform.onsubmit = event => {\n  event.preventDefault()\n  const data = new FormData(form)\n  if (!data.get('photo').name) data.delete('photo')\n  const url = editingId ? './api/reports/' + editingId : './api/reports'\n  submit(editor, () => request(url, editingId ? 'PATCH' : 'POST', data),\n    editingId ? 'Changes sent for review.' : 'Submitted for professor review. Track it in My reports.')\n}\nselect('#remove').onclick = () =>\n  submit(confirmDelete, () => request('./api/reports/' + deletingId, 'DELETE'), 'Report deleted.')\n\nselect('#logout').onclick = async () => {\n  try {\n    await request('./api/auth/logout', 'POST')\n    if(window.findItLogout)await window.findItLogout();else window.location.assign('/signout-with-chatgpt?return_to=%2F')\n  } catch (error) {\n    showError(error)\n  }\n}\nwindow.addEventListener('pageshow', event => {\n  if (event.persisted) window.location.reload()\n})\n\nasync function start() {\n  const { user } = await request('./api/auth/me')\n  select('#student').textContent = user.name\n  loadChoices(await request('./api/options'))\n  isProfessor = user.role === 'professor'\n  if(!isProfessor)request('./api/remember','POST').catch(()=>{})\n  select('#new').hidden = isProfessor\n  select('[data-view=mine]').hidden = isProfessor\n  select('[data-view=review]').hidden = !isProfessor\n  select('[data-view=matches]').hidden = isProfessor\n  select('#csv').hidden = !isProfessor\n  select('#desk-title').textContent = isProfessor ? 'Professor dashboard' : 'Student dashboard'\n  select('#desk-info').textContent = isProfessor ? 'Check student reports and verify ownership before handover.' : 'Report a lost or found item and check possible matches.'\n  if (isProfessor) select('[data-view=claims]').textContent = 'Review claims'\n  if (isProfessor) document.body.classList.add('professor')\n  setInterval(()=>{\n    if (!document.hidden && !select('dialog[open]')) summary().catch(()=>{select('#notice').textContent=refreshWarning})\n  },15000)\n  select('#new').disabled = false\n  select('main').hidden = false\n  if (!isProfessor && new URLSearchParams(location.search).get('bag') === '1') {\n    const { reports } = await request('./api/reports?mine=true')\n    history.replaceState(null, '', location.pathname)\n    if (reports.some(r => r.type === 'LOST' && r.title.toLowerCase() === 'black bag')) {\n      chooseView('mine', 'Your black bag report is already saved. Choose Edit to change it.')\n      return\n    }\n    chooseView('mine')\n    openForm()\n    select('#editor-title').textContent = 'Report your black bag'\n    form.elements.type.value = 'LOST'\n    form.elements.title.value = 'Black bag'\n    form.elements.categoryId.value = '5'\n    form.elements.description.value = 'I lost a black bag. Please hand it in to campus lost and found if you find it.'\n    form.elements.eventDate.value = ''\n    form.elements.locationId.value = ''\n    form.elements.locationId.focus()\n    return\n  }\n  chooseView(isProfessor ? 'review' : 'all')\n}\nstart().catch(showError)\n\nfunction element(tag, text, className = '') {\n  const node = document.createElement(tag)\n  node.textContent = text\n  node.className = className\n  return node\n}\nfunction control(text, action) {\n  const button = element('button', text, 'primary')\n  button.type = 'button'\n  button.onclick = action\n  return button\n}\nfunction thumbnail(id, title) {\n  const link = element('a','', 'thumbnail')\n  link.href = './api/reports/' + id + '/photo'\n  link.target = '_blank'\n  link.rel = 'noopener'\n  const img = document.createElement('img')\n  img.alt = title\n  img.loading = 'lazy'\n  if(window.findItFetch)window.findItPhoto(link,img);else img.src=link.href\n  link.append(img)\n  return link\n}\nfunction badge(status) {\n  const labels = { PENDING:'Pending', APPROVED:'Approved', REJECTED:'Rejected', RETURNED:'Returned', RECOVERED:'Recovered' }\n  return element('span', labels[status], 'badge ' + status)\n}\nselect('#claim-form').onsubmit = event => {\n  event.preventDefault()\n  const proof = select('[name=proof]').value\n  submit(select('#claim-box'), () => request('./api/reports/' + claimTarget + '/claim','POST',{proof}),\n    'Claim submitted to the campus desk.', 'claims')\n}\n\nfunction decide(item,decision,review=false) {\n  const box=select('#decision')\n  const field=select('[name=reason]')\n  const verb={APPROVE:'Approve',REJECT:'Reject',RETURN:'Mark returned'}[decision]\n  select('#decision-title').textContent=verb+(decision==='RETURN'?'':review?' report':' claim')+'?'\n  const hint=review ? (decision==='APPROVE'?'Publish this report to other students.':'Explain what the student should correct.') :\n    {APPROVE:'Verify the private detail against the item first.',REJECT:'This will reopen the item for claims.',RETURN:'Confirm only after handing the item to its owner.'}[decision]\n  select('#decision-text').textContent=item.title+' \u00b7 '+item.code+'. '+hint\n  field.value=''\n  select('#decision .problem').textContent=''\n  select('#decide').onclick=()=>{\n    const reason=field.value.trim()\n    if (reason.length<3) {\n      select('#decision .problem').textContent='Give a reason of at least 3 characters.'\n      field.focus()\n      return\n    }\n    const data={reason,decision,rev:item.rev}\n    if (!review) data.claimId=item.id\n    const url='./api/admin/reports/'+(review ? item.id+'/review' : item.reportId+'/decision')\n    submit(box,()=>request(url,'PATCH',data),item.code+' \u00b7 Decision recorded.',review?'review':'claims')\n  }\n  box.showModal()\n  field.focus()\n}\n\nfunction claimRow(c) {\n  const card = element('section','','claim-card')\n  const heading = element('div','','claim-heading')\n  if (c.hasPhoto) heading.append(thumbnail(c.reportId,c.title))\n  const details = element('div','')\n  details.append(element('h3',c.title),element('p',c.code + ' \u00b7 Found ' + c.eventDate,'hint'))\n  heading.append(details,badge(c.status))\n  card.append(heading)\n  if (isProfessor) {\n    card.append(element('p','Claimant \u00b7 ' + c.claimant + '    /    Finder \u00b7 ' + c.finder,'hint'))\n    const proof = element('div','','proof')\n    proof.append(element('b','Private detail'),element('p',c.proof))\n    card.append(proof)\n    if (['PENDING','APPROVED'].includes(c.status)) {\n      const actions = element('div','','controls')\n      const reject = control('Reject',() => decide(c,'REJECT'))\n      reject.className = 'cancel'\n      actions.append(reject, c.status === 'PENDING'\n        ? control('Approve',() => decide(c,'APPROVE'))\n        : control('Mark returned',() => decide(c,'RETURN')))\n      card.append(actions)\n    }\n  } else {\n    const note = {\n      APPROVED:'Visit the campus desk to collect the item.',\n      PENDING:'The campus desk will review your private detail.',\n      RETURNED:'The campus desk recorded the handover.',\n      REJECTED:'The claim was rejected. Check the item and contact the desk if needed.'\n    }\n    card.append(element('p',note[c.status],'hint'))\n  }\n  if (c.reason) card.append(element('p','Decision \u00b7 '+c.reason,'review-note'))\n  if (c.history?.length) card.append(timeline(c.history))\n  return card\n}\n\nasync function showClaims(current) {\n  const data = await request(isProfessor ? './api/admin/claims' : './api/claims')\n  if (current !== latestSearch) return\n  const priority = { PENDING:0, APPROVED:1, REJECTED:2, RETURNED:2 }\n  data.claims.sort((a,b) => priority[a.status] - priority[b.status])\n  select('#total').textContent = data.claims.length + (data.claims.length === 1 ? ' claim' : ' claims')\n  results.replaceChildren()\n  results.classList.toggle('empty',!data.claims.length)\n  if (!data.claims.length) results.textContent = isProfessor ? 'No claims submitted yet.' :\n    'Open Found and choose Claim item on a report posted by another student.'\n  for (const claim of data.claims) results.append(claimRow(claim))\n}\n"
const portalScript="const q=s=>document.querySelector(s)\nconst room=location.pathname.match(/^\\/c\\/([0-9a-f-]{36})\\//)?.[1]\nfunction join(key){\n  const id=key.match(/(?:^|\\/c\\/)([0-9a-f-]{36})(?:\\/|$)/i)?.[1]\n  if(!id) { q('#message').textContent='Paste the student link or class code from your professor.';return }\n  location.href='/c/'+id.toLowerCase()+'/student/'\n}\nif(q('#room')){\n  if(room)q('#room').value=room\n  q('#join').onsubmit=e=>{e.preventDefault();join(q('#room').value.trim())}\n  q('#create').onclick=async()=>{\n    q('#create').disabled=true\n    try{\n      const res=await (window.findItFetch||fetch)('/classroom',{method:'POST'})\n      const data=await res.json()\n      if(!res.ok)throw Error(data.error)\n      location.href='/c/'+data.id+'/professor/'\n    }catch(err){q('#message').textContent=err.message;q('#create').disabled=false}\n  }\n  for(const b of document.querySelectorAll('[data-role]'))b.onclick=()=>{\n    q('#join').hidden=b.dataset.role!=='student'\n    q('#staff').hidden=!q('#join').hidden\n    q('#message').textContent=''\n    for(const x of document.querySelectorAll('[data-role]'))x.setAttribute('aria-pressed',x===b?'true':'false')\n  }\n}\nif(q('#share')){\n  q('#link').value=location.origin+'/c/'+room+'/student/'\n  q('#share').onclick=async()=>{\n    q('#link').select()\n    try{await navigator.clipboard.writeText(q('#link').value); q('#share').textContent='Copied'}\n    catch{q('#share').textContent='Select and copy'}\n  }\n}\nif(q('#exit-account'))q('#exit-account').onclick=window.findItLogout\nif(q('#join'))window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()})\nif(window.findItFetch){\n  const blobs=new Set()\n  const getURL=async(url,type)=>{\n    const res=await window.findItFetch(url)\n    if(!res.ok)throw Error('Access denied')\n    const mime=res.headers.get('content-type')?.split(';')[0]\n    const blob=new Blob([await res.arrayBuffer()],{type:type||(mime==='image/png'?'image/png':'image/jpeg')})\n    const local=URL.createObjectURL(blob)\n    blobs.add(local)\n    return local\n  }\n  window.findItPhoto=async(link,img)=>{\n    const path=link.href\n    link.removeAttribute('href')\n    try{link.href=img.src=await getURL(path)}catch{img.alt='Photo unavailable'}\n  }\n  for(const id of ['api','csv']){\n    const anchor=document.getElementById(id)\n    if(!anchor)continue\n    anchor.onclick=async e=>{\n      e.preventDefault()\n      try{\n        const url=await getURL(anchor.href,id==='api'?'application/json':'text/csv')\n        const a=document.createElement('a')\n        a.href=url\n        if(id==='api'){a.target='_blank';a.rel='noopener'}\n        else a.download='FindIt.csv'\n        a.click()\n      }catch{q('#notice').textContent='Unable to open this file. Sign in again.'}\n    }\n  }\n  window.addEventListener('pagehide',()=>blobs.forEach(url=>URL.revokeObjectURL(url)))\n}\n"
const intro="<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>Sign in | FindIt</title>\n  <link rel=\"stylesheet\" href=\"/style.css\">\n  <link rel=\"icon\" href=\"data:,\">\n  <script src=\"/portal.js\" defer></script>\n</head>\n<body>\n  <header>\n    <div class=\"logo\">\n      <svg viewBox=\"0 0 36 40\" width=\"31\" height=\"35\" aria-hidden=\"true\">\n        <path fill=\"#234bdd\" d=\"M18 39Q1 25 1 17A17 17 0 1 1 35 17Q35 25 18 39Z\"/>\n        <path d=\"m11 17 5 5 9-10\" fill=\"none\" stroke=\"white\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>\n      </svg>\n      FindIt\n    </div>\n    <span class=\"subtitle\">Campus lost &amp; found</span>\n  </header>\n  <main class=\"entry\">\n    <section class=\"intro\">\n      <svg viewBox=\"0 0 350 205\" aria-hidden=\"true\">\n        <path d=\"M0 108C16 177 135 203 119 126C102 47 58 172 202 175S330 105 345 72\" fill=\"none\" stroke=\"#a4bcff\" stroke-width=\"3\" stroke-dasharray=\"6 7\"/>\n        <g transform=\"rotate(-12 178 95)\">\n          <rect width=\"100\" height=\"141\" x=\"132\" y=\"29\" rx=\"15\" fill=\"#142c8c\"/>\n          <rect width=\"100\" height=\"141\" x=\"126\" y=\"23\" rx=\"15\" fill=\"#f9fbff\"/>\n          <rect width=\"76\" height=\"29\" x=\"138\" y=\"36\" rx=\"6\" fill=\"#b9ccff\"/>\n          <path d=\"M185 47h15m-23 9h23\" stroke=\"#3754bf\" stroke-width=\"3\" stroke-linecap=\"round\"/>\n          <g stroke=\"#87a7fb\" stroke-width=\"15\" stroke-linecap=\"round\">\n            <path d=\"M147 83h1m21 0h1m-23 27h1m21 0h1m-23 27h1m21 0h1\"/>\n          </g>\n          <rect x=\"190\" y=\"75\" width=\"23\" height=\"17\" rx=\"6\" fill=\"#345ad3\"/>\n          <rect x=\"190\" y=\"101\" width=\"23\" height=\"45\" rx=\"6\" fill=\"#ffcb43\"/>\n          <path d=\"M196 123h11m-5-6v12\" stroke=\"#734512\" stroke-linecap=\"round\" stroke-width=\"2.5\"/>\n        </g>\n        <g fill=\"#ffdb63\">\n          <path d=\"M72 36l6 17 17 6-17 6-6 17-6-17-17-6 17-6zm207 67 5 16 16 5-16 5-5 16-5-16-16-5 16-5z\"/>\n          <circle cx=\"272\" cy=\"49\" r=\"5\"/><circle cx=\"45\" cy=\"120\" r=\"4\"/>\n        </g>\n      </svg>\n      <h1>Find it together.</h1>\n      <p>Report a missing item, check possible matches and arrange a verified handover.</p>\n    </section>\n    <section class=\"account\">\n      "
const options={"locations": [{"id": 5, "name": "Auditorium", "building": "Student Centre"}, {"id": 4, "name": "Canteen", "building": "Student Centre"}, {"id": 3, "name": "Computer Lab", "building": "Academic Block"}, {"id": 6, "name": "Kabaddi Court", "building": "Sports Centre"}, {"id": 1, "name": "Library", "building": "Academic Block"}, {"id": 7, "name": "Other campus location", "building": "Campus"}, {"id": 2, "name": "Room 213", "building": "Academic Block"}], "categories": [{"id": 4, "name": "Accessories"}, {"id": 5, "name": "Bags"}, {"id": 2, "name": "Bottles"}, {"id": 1, "name": "Electronics"}, {"id": 3, "name": "Stationery"}]}
const samples=[{"code": "F01", "type": "FOUND", "title": "Black scientific calculator", "description": "Grey slide cover", "categoryId": 1, "locationId": 3, "eventDate": "2026-11-29", "status": "OPEN", "location": "Computer Lab", "building": "Academic Block", "category": "Electronics"}, {"code": "F02", "type": "FOUND", "title": "Blue steel bottle", "description": "White band around the middle", "categoryId": 2, "locationId": 1, "eventDate": "2026-11-28", "status": "OPEN", "location": "Library", "building": "Academic Block", "category": "Bottles"}, {"code": "F03", "type": "FOUND", "title": "White earbud case", "description": "Small round charging case", "categoryId": 1, "locationId": 4, "eventDate": "2026-11-27", "status": "OPEN", "location": "Canteen", "building": "Student Centre", "category": "Electronics"}, {"code": "F04", "type": "FOUND", "title": "Black scientific calculator", "description": "Flat protective cover", "categoryId": 1, "locationId": 2, "eventDate": "2026-11-26", "status": "OPEN", "location": "Room 213", "building": "Academic Block", "category": "Electronics"}, {"code": "F05", "type": "FOUND", "title": "Blue steel bottle", "description": "Wide mouth and a loop handle", "categoryId": 2, "locationId": 6, "eventDate": "2026-11-25", "status": "OPEN", "location": "Kabaddi Court", "building": "Sports Centre", "category": "Bottles"}, {"code": "F06", "type": "FOUND", "title": "Pencil pouch", "description": "Black fabric pouch", "categoryId": 3, "locationId": 1, "eventDate": "2026-11-24", "status": "OPEN", "location": "Library", "building": "Academic Block", "category": "Stationery"}, {"code": "F07", "type": "FOUND", "title": "Black reading glasses", "description": "Rectangular frame in a plain case", "categoryId": 4, "locationId": 2, "eventDate": "2026-11-23", "status": "OPEN", "location": "Room 213", "building": "Academic Block", "category": "Accessories"}, {"code": "F08", "type": "FOUND", "title": "Blue steel bottle", "description": "Dark flip top", "categoryId": 2, "locationId": 3, "eventDate": "2026-11-22", "status": "OPEN", "location": "Computer Lab", "building": "Academic Block", "category": "Bottles"}, {"code": "F09", "type": "FOUND", "title": "Black scientific calculator", "description": "Two-line display", "categoryId": 1, "locationId": 4, "eventDate": "2026-11-21", "status": "OPEN", "location": "Canteen", "building": "Student Centre", "category": "Electronics"}, {"code": "F10", "type": "FOUND", "title": "Spiral notebook", "description": "Green cover and lined paper", "categoryId": 3, "locationId": 6, "eventDate": "2026-11-20", "status": "OPEN", "location": "Kabaddi Court", "building": "Sports Centre", "category": "Stationery"}, {"code": "F11", "type": "FOUND", "title": "Blue steel bottle", "description": "Smooth surface and screw top", "categoryId": 2, "locationId": 2, "eventDate": "2026-11-19", "status": "OPEN", "location": "Room 213", "building": "Academic Block", "category": "Bottles"}, {"code": "F12", "type": "FOUND", "title": "USB cable", "description": "Braided white charging cable", "categoryId": 1, "locationId": 3, "eventDate": "2026-11-18", "status": "OPEN", "location": "Computer Lab", "building": "Academic Block", "category": "Electronics"}, {"code": "F13", "type": "FOUND", "title": "Black scientific calculator", "description": "Grey keys and removable lid", "categoryId": 1, "locationId": 5, "eventDate": "2026-11-17", "status": "OPEN", "location": "Auditorium", "building": "Student Centre", "category": "Electronics"}, {"code": "F14", "type": "FOUND", "title": "Black scientific calculator", "description": "Dark cover and a two-line display", "categoryId": 1, "locationId": 1, "eventDate": "2026-11-16", "status": "OPEN", "location": "Library", "building": "Academic Block", "category": "Electronics"}, {"code": "F15", "type": "FOUND", "title": "Silver key ring", "description": "Two keys and a blue fob", "categoryId": 4, "locationId": 5, "eventDate": "2026-11-15", "status": "OPEN", "location": "Auditorium", "building": "Student Centre", "category": "Accessories"}, {"code": "F16", "type": "FOUND", "title": "Graph book", "description": "Red cover with square grid pages", "categoryId": 3, "locationId": 2, "eventDate": "2026-11-14", "status": "OPEN", "location": "Room 213", "building": "Academic Block", "category": "Stationery"}, {"code": "F17", "type": "FOUND", "title": "Blue steel bottle", "description": "Silver lid and a carry loop", "categoryId": 2, "locationId": 4, "eventDate": "2026-11-13", "status": "OPEN", "location": "Canteen", "building": "Student Centre", "category": "Bottles"}, {"code": "F18", "type": "FOUND", "title": "White earbud case", "description": "Oval case with a small LED", "categoryId": 1, "locationId": 1, "eventDate": "2026-11-12", "status": "OPEN", "location": "Library", "building": "Academic Block", "category": "Electronics"}, {"code": "F19", "type": "FOUND", "title": "Blue sports bag", "description": "Single shoulder strap", "categoryId": 4, "locationId": 6, "eventDate": "2026-11-11", "status": "OPEN", "location": "Kabaddi Court", "building": "Sports Centre", "category": "Accessories"}, {"code": "F20", "type": "FOUND", "title": "Black power bank", "description": "Two USB ports", "categoryId": 1, "locationId": 5, "eventDate": "2026-11-10", "status": "OPEN", "location": "Auditorium", "building": "Student Centre", "category": "Electronics"}]
// Firebase authenticates the supplied ID token. Never use a browser-supplied email as an account ID.
function authConfig(env){
  const projectId=env.FIREBASE_PROJECT_ID, apiKey=env.FIREBASE_WEB_KEY
  if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId||'')||!/^AIza[\w-]{35}$/.test(apiKey||''))return null
  return {apiKey,projectId,authDomain:projectId+'.firebaseapp.com',github:env.FIREBASE_GITHUB==='on',google:env.FIREBASE_GOOGLE==='on'}
}
async function firebaseUser(token,config){
  if(!config || token.length>8192 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token))return null
  // Decode only to reject malformed, expired, unverified or out-of-project tokens early.
  let claims
  try{
    const raw=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')
    claims=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(raw),c=>c.charCodeAt(0))))
  }catch{return null}
  const now=Math.floor(Date.now()/1000)
  if(claims?.aud!==config.projectId||claims.iss!=='https://securetoken.google.com/'+config.projectId||
     !Number.isInteger(claims.exp)||claims.exp<=now||!Number.isInteger(claims.iat)||claims.iat>now+60||
     !Number.isInteger(claims.auth_time)||claims.auth_time>now+60||claims.firebase?.tenant||
     claims.email_verified!==true||!claims.email||!claims.sub||claims.sub.length>128)return null
  const providers=['password']
  if(config.google)providers.push('google.com')
  if(config.github)providers.push('github.com')
  if(!providers.includes(claims.firebase?.sign_in_provider))return null
  const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+config.apiKey,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token}),redirect:'manual'
  })
  if(response.status===400||response.status===401)return null
  if(!response.ok){console.error('Firebase verification HTTP',response.status);throw Error('Identity provider unavailable')}
  const account=(await response.json()).users?.[0]
  if(!account?.localId||account.localId!==claims.sub||account.disabled||account.tenantId||
    account.emailVerified!==true||account.email!==claims.email||Number(account.validSince||0)>claims.auth_time)return null
  return {id:'firebase:'+config.projectId+':'+account.localId,email:account.email}
}
const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')

// Keep the review and the event that explains it in the same versioned write.
function record(row, action, actor, reason = '', claim = null) {
  row.history.push({at:Date.now(), action, by:actor.id, reason,
    claimant:claim?.student, claimId:claim?.id})
}
function staff(user) { return user.role === 'professor' }
function visible(row,user) {
  return staff(user) || row.authorId === user.id || row.review === 'APPROVED'
}
function code(row) {
  return row.serial ? 'FI-' + String(row.serial).padStart(5,'0') : 'R-' + row.id.toUpperCase()
}
function status(row) {
  if (row.history.at(-1)?.action==='Item recovered') return 'RECOVERED'
  const state = row.claims.at(-1)?.status
  return !state || state === 'REJECTED' ? 'OPEN' : state
}
function validReason(value) {
  return typeof value === 'string' && value.trim().length >= 3 && value.trim().length <= 300
}

const {locations,categories}=options
const search=(q,l,c)=>samples.filter(x=>(x.title+' '+x.description).toLowerCase().includes(q.toLowerCase())&&(!l||x.locationId===l)&&(!c||x.categoryId===c))
const common={'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer',
  'content-security-policy':"default-src 'self'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}
const send=(text,type='text/html',status=200,more={})=>new Response(text,{status,headers:{...common,'content-type':type+'; charset=utf-8',...more}})
const json=(obj,status=200)=>send(JSON.stringify(obj),'application/json',status)
const err=(msg,status=400)=>json({error:msg},status)
const randomUUID=()=>crypto.randomUUID()
function portal(user,path,msg='',config=null,email='',last=''){
  const external=!!config&&!user
  const introPage=external?intro.replace('/portal.js','/signin.js'):intro
  const headers=external?{'content-security-policy':common['content-security-policy']+
    "; script-src 'self' https://www.gstatic.com/firebasejs/ https://apis.google.com; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://www.gstatic.com; frame-src https://"+config.authDomain+"; style-src 'self' 'unsafe-inline'"}:{}

  const signIn='/signin-with-chatgpt?return_to='+encodeURIComponent(path)
  const buttons=user?`<p class="who">Signed in as <strong>${escapeText(email||"ChatGPT user")}</strong></p><div class="portal" role="group" aria-label="Your role">
  <button data-role="student" aria-pressed="true">Student</button><button data-role="professor" aria-pressed="false">Professor</button></div>
  <form id="join"><h2>Join your class</h2><label>Student link or class code<input id="room" value="${last}" required placeholder="Paste the link from your professor"></label>
  <button class="primary">Open student dashboard</button></form>
  <div hidden id="staff"><h2>Professor dashboard</h2><p class="hint">Open your own classroom and copy its link for students. Only you can review reports in this classroom.</p>
  <button id="create" class="primary">Open my classroom</button></div>
  ${user.startsWith('firebase:')?'<button id="exit-account" class="text-action">Sign out</button>':'<a href="/signout-with-chatgpt?return_to=%2F" target="_top">Sign out</a>'}`:
  config?signinHTML.replace('CHAT_LOGIN',signIn):
  `<h2>Campus lost and found</h2><p class="hint">Sign in to create a classroom or join with a class link.</p>
  <a class="primary login" target="_top" href="${signIn}">Sign in with ChatGPT</a>`
  return send(introPage+buttons+'<p role="status" aria-live="polite" id="message" class="error">'+escapeText(msg)+'</p></section></main></body></html>','text/html',200,headers)
}
const onlyIf=obj=>obj?{etagMatches:obj.etag}:{etagDoesNotMatch:'*'}
async function handle(request,env){
  const u=new URL(request.url),p=u.pathname, method=request.method, bucket=env.BUCKET
  const config=authConfig(env)
  if(method!=='GET' && request.headers.get('origin')!==u.origin)return err('Use this site to submit the form.',403)
  if(p==='/style.css')return send(css,'text/css')
  if(p==='/portal.js')return send(portalScript,'text/javascript')
  if(p==='/search.js')return send(appScript,'text/javascript')
  if(p==='/favicon.ico')return new Response(null,{status:204})
  if(p==='/signin.js')return send(signinScript,'text/javascript')
  if(p==='/web-config'&&config)return json(config)
  const token=request.headers.get('X-FindIt-Token')
  let verified
  if(token!==null){
    try{verified=await firebaseUser(token,config)}catch(e){console.error('Account verification failed',e.name);return err('Unable to check your account. Retry shortly.',503)}
    if(!verified)return err('Verify your email and sign in again.',401)
  }
  const id=verified?.id||request.headers.get('oai-authenticated-user-id')
  const email=verified?.email||request.headers.get('oai-authenticated-user-email')||''
  const lastKey=id?'last-class/'+encodeURIComponent(id):null
  if(p==='/' || p==='/login.html'){
    const stored=id&&bucket?await bucket.get(lastKey):null
    const last=stored?await stored.text():''
    return portal(id,'/','',config,email,/^[a-f0-9-]{36}$/.test(last)?last:'')
  }
  const parts=p.match(/^\/c\/([a-f0-9-]{36})\/(student|professor)\/(.*)$/)
  if(!id) return parts&&!parts[3]?portal(null,p,'',config):err('Please sign in.',401)
  if(!bucket)return err('Classroom storage is unavailable.',503)
  if(p==='/classroom' && method==='POST'){
    const key='owners/'+encodeURIComponent(id)
    const old=await bucket.get(key)
    if(old)return json({id:await old.text()})
    const room=randomUUID()
    await bucket.put('rooms/'+room,JSON.stringify({owner:id,serial:0,rows:[],read:{}}),{onlyIf:onlyIf(null)})
    const first=await bucket.put(key,room,{onlyIf:onlyIf(null)})
    if(!first){await bucket.delete('rooms/'+room);return json({id:await (await bucket.get(key)).text()})}
    return json({id:room})
  }
  if(!parts)return err('Page not found.',404)
  const [,room,role,path]=parts, key='rooms/'+room
  const object=await bucket.get(key)
  if(!object)return path?err('Unknown classroom.',404):portal(id,'/','Classroom not found. Check the student link.',config,email)
  const state=await object.json(), prof=role==='professor'
  if(prof && state.owner!==id)return path?err('Access denied.',403):portal(id,'/','Only the creator can open this professor dashboard.',config,email)
  const studentLink='/c/'+room+'/student/'
  if(!path) return send(appHTML.replace('<!--share-->',prof?'<section id="invite"><label>Student link<input readonly id="link"></label><button class="primary" id="share">Copy student link</button><a href="'+studentLink+'">Student view</a></section>':''))
  const user={id:role+'-'+id,role,name:prof?'Professor':'Student',readAt:state.read[role+'-'+id]||0}
  if(path==='api/auth/me')return json({user:{name:email||user.name,role}})
  if(path==='api/remember'&&method==='POST'&&!prof){
    await bucket.put(lastKey,room)
    return new Response(null,{status:204})
  }
  if(path==='api/auth/logout')return new Response(null,{status:204})
  if(path==='api/options')return json(options)
  if(path.startsWith('api/admin/')&&!prof)return err('Professor access required.',403)
  if(path==='api/admin/reports.csv'&&prof){
    const rows=state.rows.map(r=>[r.id,code(r),r.type,r.categoryId,r.locationId,r.eventDate,r.review,status(r)].join(','))
    return send(['id,code,type,categoryId,locationId,date,review,status',...rows].join('\r\n'),'text/csv',200,{'Content-Disposition':'attachment; filename="FindIt.csv"'})
  }
  let dirty=false,upload=null,removePhoto=null
  const store={
    list:async(f={})=>state.rows.filter(r=>(!f.authorId||r.authorId===f.authorId)&&(!f.type||r.type===f.type)&&(!f.categoryId||r.categoryId===f.categoryId)&&(!f.locationId||r.locationId===f.locationId)&&(!f.q||(r.title+' '+r.description).toLowerCase().includes(f.q.toLowerCase()))),
    find:async id=>state.rows.find(r=>r.id===id),
    create:async(authorId,fields)=>{
      const row={id:randomUUID(),authorId,createdAt:Date.now(),serial:++state.serial,review:'PENDING',rev:0,history:[],claims:[],...fields}
      record(row,'Report submitted',user)
      state.rows.unshift(row);dirty=true;return row
    },
    save:async row=>{row.rev++;dirty=true;return true},
    remove:async row=>{state.rows=state.rows.filter(r=>r.id!==row.id);dirty=true;return true}
  }
  const accounts={byId:async who=>({email:'Student '+who.slice(-6)}),markRead:async(who,time)=>{state.read[who]=time;dirty=true}}
  const photos={
    save:async f=>{const name='photos/'+room+'/'+randomUUID();upload={name,f};return name},
    remove:async name=>{removePhoto=name},
    upload:async(req,res,next)=>next(),
    send:async(req,res)=>{
      if(!req.record?.photo)return err('No photo.',404)
      const data=await bucket.get(req.record.photo)
      if(!data)return err('No photo.',404)
      return new Response(data.body,{headers:{...common,'content-type':data.httpMetadata.contentType,'content-security-policy':"default-src 'none'; sandbox"}})
    }
  }
  const req={method,query:Object.fromEntries(u.searchParams),user,params:{},body:{}}
  if(['POST','PATCH'].includes(method)){
    const limit=Number(request.headers.get('content-length')||0)
    if(limit>5400000)return err('Photo too large.',413)
    if(request.headers.get('content-type')?.startsWith('multipart/form-data')){
      const fields=await request.formData(), f=fields.get('photo')
      if(f&&f.size){
        if(f.size>5242880)return err('Use a photo under 5 MB.',413)
        const a=new Uint8Array(await f.slice(0,8).arrayBuffer())
        if(!(f.type==='image/jpeg' && a[0]===255 && a[1]===216 && a[2]===255 || f.type==='image/png' && a.join(',')==='137,80,78,71,13,10,26,10'))return err('Choose a JPEG or PNG photo.')
        req.file=f
      }
      fields.delete('photo');req.body=Object.fromEntries(fields)
    }else{
      if(limit>8192)return err('Request too large.',413)
      try{req.body=await request.json()}catch{return err('Invalid JSON.')}
    }
  }
  if(path==='api/reports'&&method==='POST'&&state.rows.length>=250)return err('Classroom limit reached.',409)
  const res={n:200,status(n){this.n=n;return this},json(obj){return pending=json(obj,this.n)},sendStatus(n){return pending=new Response(null,{status:n})}}
  const routes=[]
  function group(prefix){
    const g={param:(k,fn)=>g.init=fn,use:()=>{}}
    for(const m of ['get','post','patch','delete'])g[m]=(route,...handlers)=>{
      const pattern='^'+prefix+(route==='/'?'':route.replace(':id','([a-zA-Z0-9-]+)'))+'$'
      routes.push({method:m.toUpperCase(),rx:new RegExp(pattern),handlers,g})
    }
    return g
  }
  const admin=group('api/admin'),router=group('api/reports'), dashboard=group('api/dashboard')
  async function claim(req,res) {
  const row = req.record
  if (!row || row.type !== 'FOUND') return res.status(400).json({error:'Choose a student-posted found item.'})
  if (req.user.role !== 'student' || row.authorId === req.user.id) {
    return res.status(403).json({error:'Only another student can claim this item.'})
  }
  if (row.review !== 'APPROVED') return res.status(409).json({error:'This report has not been approved.'})
  const proof = typeof req.body?.proof === 'string' ? req.body.proof.trim() : ''
  if (proof.length < 5 || proof.length > 400) {
    return res.status(400).json({error:'Enter a private detail of 5 to 400 characters.'})
  }
  if (status(row) !== 'OPEN') return res.status(409).json({error:'This item is being claimed or has been returned.'})
  const entry = {id:randomUUID(), student:req.user.id, title:row.title, eventDate:row.eventDate, proof, status:'PENDING', submitted:Date.now()}
  row.claims.push(entry)
  record(row,'Claim submitted',req.user,'',entry)
  req.stage = 'REPORT_WRITE'
  if (!await store.save(row)) return res.status(409).json({error:'Report changed. Refresh the list.'})
  res.status(201).json({ id:entry.id, status:entry.status })
}

async function getClaims(user) {
  const rows = await store.list()
  const claims = []
  for (const row of rows) {
    for (const c of row.claims) {
      if (!staff(user) && c.student !== user.id) continue
      const published = row.review==='APPROVED' || staff(user)
      const entry = {id:c.id, reportId:row.id, title:published ? row.title : (c.title || 'Previous report'), code:code(row),
        status:c.status, reason:c.reason || '', rev:row.rev,
        history:row.history.filter(e=>e.claimId===c.id).map(({action,at,reason})=>({action,at,reason})), submitted:c.submitted, eventDate:published ? row.eventDate : (c.eventDate || '—'), hasPhoto:published && !!row.photo}
      if (staff(user)) {
        entry.proof = c.proof
        entry.claimant = (await accounts.byId(c.student))?.email || 'Unavailable'
        entry.finder = (await accounts.byId(row.authorId))?.email || 'Unavailable'
      }
      claims.push(entry)
    }
  }
  return {claims:claims.sort((a,b)=>b.submitted-a.submitted),count:rows.length}
}

async function mine(req,res) {
  const { claims } = await getClaims(req.user)
  res.json({claims})
}

admin.use((req,res,next) => {
  if (!staff(req.user)) return res.status(403).json({error:'Staff access required.'})
  next()
})
admin.patch('/reports/:id/review',async(req,res)=>{
  const row = await store.find(req.params.id)
  if (!row) return res.status(404).json({error:'Report not found.'})
  const {decision,reason,rev} = req.body || {}
  if (!['APPROVE','REJECT'].includes(decision) || !validReason(reason))
    return res.status(400).json({error:'Choose a decision and give a reason of 3 to 300 characters.'})
  if (row.review !== 'PENDING' || rev !== row.rev) return res.status(409).json({error:'Report changed. Refresh before reviewing.'})
  row.review = decision==='APPROVE' ? 'APPROVED' : 'REJECTED'
  record(row,decision==='APPROVE' ? 'Report approved' : 'Report rejected',req.user,reason.trim())
  if (!await store.save(row)) return res.status(409).json({error:'Another change was saved. Refresh your list.'})
  res.json({review:row.review})
})
admin.get('/claims',async (req,res)=>res.json(await getClaims(req.user)))
admin.patch('/reports/:id/decision', async (req,res) => {
  const row = await store.find(req.params.id)
  if (!row) return res.status(404).json({error:'Report not found.'})
  if (row.review!=='APPROVED') return res.status(409).json({error:'Review the item report before the claim.'})
  const current = row.claims.at(-1)
  if (!current || current.id !== req.body?.claimId) {
    return res.status(409).json({error:'Refresh the dashboard before reviewing this claim.'})
  }
  if (req.body.rev !== row.rev) return res.status(409).json({error:'Claim changed. Refresh the list.'})
  if (!validReason(req.body.reason)) return res.status(400).json({error:'Give a reason of 3 to 300 characters.'})
  const decision = req.body.decision
  if (!['APPROVE','REJECT','RETURN'].includes(decision)) return res.status(400).json({error:'Unknown decision.'})
  if (decision === 'APPROVE' && current.status === 'PENDING') current.status = 'APPROVED'
  else if (decision === 'REJECT' && ['PENDING','APPROVED'].includes(current.status)) current.status = 'REJECTED'
  else if (decision === 'RETURN' && current.status === 'APPROVED') current.status = 'RETURNED'
  else return res.status(409).json({error:'Check the current claim status first.'})
  current.updated = Date.now()
  current.reason = req.body.reason.trim()
  const label = {APPROVE:'Claim approved',REJECT:'Claim rejected',RETURN:'Item returned'}
  record(row,label[decision],req.user,current.reason,current)
  req.stage = 'REPORT_WRITE'
  if (!await store.save(row)) return res.status(409).json({error:'Another decision was recorded. Refresh.'})
  res.json({status:current.status})
})


const desk={status,claim}
group('api').get('/claims',mine)
group('api').get('/dashboard',async(req,res)=>dashboardHandler(req,res))
function match(a,b) {
  if (a.authorId === b.authorId || a.type === b.type || a.categoryId !== b.categoryId) return null
  const [lost,found] = a.type === 'LOST' ? [a,b] : [b,a]
  const days = (Date.parse(found.eventDate)-Date.parse(lost.eventDate))/86400000
  if (days < 0 || days > 30) return null
  const words = title => title.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []
  const common = words(a.title).filter(w=>words(b.title).includes(w))
  const samePlace = a.locationId === b.locationId
  if (!common.length && !samePlace) return null
  const clues = ['Same category']
  if (samePlace) clues.push('same location')
  if (common.length) clues.push('similar title')
  clues.push(days === 0 ? 'same day' : days+' day'+(days===1?'':'s')+' apart')
  return {id:b.id, forCode:code(a), forTitle:a.title, clues:clues.join(' · '),
    points: Number(samePlace)*3 + Math.min(common.length,3)*2 + Number(days<=2),
    at:Math.max(a.history.at(-1)?.at || a.createdAt,b.history.at(-1)?.at || b.createdAt)}
}

async function dashboardHandler(req,res){
  const user = req.user
  const professor = staff(user)
  const rows = await store.list()
  const own = rows.filter(r=>r.authorId===user.id)
  const alerts = [], matches = []
  const claims = rows.flatMap(r=>r.claims).filter(c=>professor || c.student===user.id)
  for (const row of rows) {
    for (const event of row.history) {
      const isAuthor = user.id===row.authorId
      const isClaimant = user.id===event.claimant
      if (event.by===user.id || !(professor || isAuthor || isClaimant)) continue
      const reason = !event.claimId || professor || isClaimant ? event.reason : ''
      const target = event.claimId && (isClaimant || professor) ? 'claims' : professor ? 'review' : 'mine'
      const title = isClaimant && row.review!=='APPROVED' ? 'Previous report' : row.title
      alerts.push({at:event.at,title,code:code(row),message:event.action,reason,target})
    }
  }
  const open = rows.filter(r=>r.review==='APPROVED' && status(r)==='OPEN')
  for (const a of open.filter(r=>r.authorId===user.id)) {
    for (const b of open) {
      const pair = match(a,b)
      if (!pair) continue
      matches.push(pair)
      alerts.push({at:pair.at,code:code(b),title:b.title,message:'Possible match for '+code(a),target:'matches'})
    }
  }
  matches.sort((a,b)=>b.points-a.points || b.at-a.at)
  alerts.sort((a,b)=>b.at-a.at)
  const pendingClaims = claims.filter(c=>c.status==='PENDING').length
  const pending = rows.filter(r=>r.review==='PENDING').length
  const stats = professor ?
    {'Student reports':rows.length,'Awaiting review':pending,'Pending claims':pendingClaims,
      'Returned':claims.filter(c=>c.status==='RETURNED').length} :
    {'My reports':own.length,'In review':own.filter(r=>r.review==='PENDING').length,
      'Possible matches':matches.length,'My claims':claims.length}
  res.json({stats,alerts,matches,readAt:user.readAt || 0,pending:professor ? pending : undefined})
}
dashboard.patch('/read',async(req,res)=>{
  const at = req.body?.at
  if (!Number.isSafeInteger(at) || at<0 || at>Date.now()) return res.status(400).json({error:'Invalid notification time.'})
  await accounts.markRead(req.user.id,at)
  res.sendStatus(204)
})
const allowed = ['type', 'title', 'description', 'locationId', 'categoryId', 'eventDate']

function choice(id, options) {
  return options.find(item => String(item.id) === String(id) && ['number','string'].includes(typeof id))
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return !isNaN(date) && date.toISOString().slice(0, 10) === value &&
    value <= new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'})
}

// Only these six fields can be supplied by a student.
function validate(input, current = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || !Object.keys(input).length ||
      Object.keys(input).some(k => !allowed.includes(k))) {
    return { error: 'Provide only the editable report fields.' }
  }
  const data = { ...current, ...input }
  const title = typeof data.title === 'string' ? data.title.trim() : ''
  const description = typeof data.description === 'string' ? data.description.trim() : ''
  if (!['LOST','FOUND'].includes(data.type)) return { error: 'Choose Lost or Found.' }
  if (!title || title.length > 80) return { error: 'Enter an item name of up to 80 characters.' }
  if (!description || description.length > 400) return { error: 'Enter a description of up to 400 characters.' }
  const category = choice(data.categoryId, categories)
  const location = choice(data.locationId, locations)
  if (!location || !category) return { error: 'Choose a campus location and a category.' }
  if (!validDate(data.eventDate)) return { error: 'Choose a valid date no later than today.' }
  return { fields: { title, description, type: data.type, eventDate: data.eventDate,
    categoryId: category.id, locationId: location.id } }
}

// Keep private IDs and account information out of public listings.
function view(row, user) {
  const location = choice(row.locationId, locations)
  return {
    id: row.id, code: code(row), type: row.type, status: desk.status(row), hasPhoto: !!row.photo,
    title: row.title, description: row.description, eventDate: row.eventDate,
    categoryId: row.categoryId, category: choice(row.categoryId, categories).name,
    locationId: row.locationId, location: location.name, building: location.building,
    mine: row.authorId === user.id, sample: false, review:row.review, rev:row.rev,
    ...(staff(user) || row.authorId === user.id ? {
      history:row.history.map(e=>({action:e.action,at:e.at,reason:!e.claimId || staff(user) ? e.reason : ''})),
      canDelete:row.claims.length===0, reason:row.history.filter(e=>!e.claimId).at(-1)?.reason || ''
    } : {})
  }
}

function sampleView(row) {
  return { ...row, id: row.code, type: 'FOUND', status: 'OPEN', mine: false, sample: true }
}

router.get('/', async (req, res) => {
  const { q = '', type = '', mine = 'false', locationId, categoryId } = req.query
  if (typeof q !== 'string' || q.length > 80 || !['', 'LOST','FOUND'].includes(type) ||
      !['true','false'].includes(mine) ||
      (locationId && !choice(locationId, locations)) || (categoryId && !choice(categoryId, categories))) {
    return res.status(400).json({ error: 'Check your search text and filters.' })
  }
  const filters = { q: q.trim(), type: type || null, authorId: mine === 'true' ? req.user.id : null,
    locationId: locationId ? Number(locationId) : null, categoryId: categoryId ? Number(categoryId) : null }
  req.stage = 'REPORT_READ'
  const items = await store.list(filters)
  const reports = items.filter(row=>visible(row,req.user)).map(row => view(row,req.user))
  if (!filters.authorId && type !== 'LOST' && req.query.samples !== 'false') {
    reports.push(...search(filters.q, filters.locationId, filters.categoryId).map(sampleView))
  }
  res.json({ count: reports.length, reports })
})

async function saveReport(req, res) {
  if (req.user.role !== 'student') return res.status(403).json({error:'Post with a student account.'})
  const { removePhoto, ...body } = req.body || {}
  const { fields, error } = validate(body, req.report)
  if (error) return res.status(400).json({ error })
  req.stage = 'REPORT_WRITE'
  const old = req.record?.photo
  const uploaded = req.file ? await photos.save(req.file) : null
  fields.photo = uploaded || (removePhoto === 'yes' ? null : old || null)
  let saved = false
  try {
    if (!req.record) {
      const report = await store.create(req.user.id, fields)
      saved = true
      return res.status(201).json(view(report, req.user))
    }
    Object.assign(req.record,fields,{review:'PENDING'})
    record(req.record,'Report edited and resubmitted',req.user)
    saved = await store.save(req.record)
    if (!saved) return res.status(409).json({error:'Report changed. Refresh the list.'})
    if (old && old !== fields.photo) await photos.remove(old)
    res.json(view({ ...req.record, rev:req.record.rev }, req.user))
  } finally {
    if (!saved && uploaded) await photos.remove(uploaded)
  }
}
router.post('/', photos.upload, saveReport)

const missing = res => res.status(404).json({ error: 'Report not found. Refresh your list.' })
router.param('id', async (req, res, next, id) => {
  req.stage = 'REPORT_READ'
  if (/^F\d\d$/.test(id)) {
    const sample = search('', null, null).find(r => r.code === id)
    if (!sample) return missing(res)
    req.report = sampleView(sample)
  } else {
    const item = await store.find(id)
    if (!item || !visible(item,req.user)) return missing(res)
    req.record = item
    req.report = view(item, req.user)
  }
  next()
})

router.get('/:id', (req, res) => res.json(req.report))

function owner(req, res, next) {
  if (!req.report.mine) return res.status(403).json({ error: 'You can change only your own reports.' })
  if (req.record.claims.length && req.method === 'DELETE') return res.status(409).json({error:'Reports with a claim history must be retained.'})
  if (req.report.status !== 'OPEN') return res.status(409).json({error:'This report is locked during a claim or after return.'})
  next()
}

router.get('/:id/photo', photos.send)
router.post('/:id/claim', desk.claim)
router.patch('/:id/recover',owner,async(req,res)=>{
  const row=req.record
  if (row.type!=='LOST' || row.review!=='APPROVED' || req.body?.rev!==row.rev)
    return res.status(409).json({error:'Refresh and choose an approved lost report.'})
  record(row,'Item recovered',req.user)
  if (!await store.save(row)) return res.status(409).json({error:'Report changed. Refresh the list.'})
  res.json({status:'RECOVERED'})
})
router.patch('/:id', owner, photos.upload, saveReport)
router.delete('/:id', owner, async (req, res) => {
  req.stage = 'REPORT_WRITE'
  if (!await store.remove(req.record)) return res.status(409).json({error:'Report changed. Refresh your list.'})
  await photos.remove(req.record.photo)
  res.sendStatus(204)
})

  const route=routes.find(r=>r.method===method && r.rx.test(path))
  if(!route)return err('Unknown route.',404)
  req.params.id=path.match(route.rx)[1]
  const calls=[...route.handlers]
  if(req.params.id&&route.g.init)calls.unshift(route.g.init)
  let pending
  async function run(){const fn=calls.shift();let rest;const out=await fn(req,res,()=>rest=run(),req.params.id);return out||rest}
  const response=await run() || pending
  if(!dirty||!response.ok)return response
  if(JSON.stringify(state).length>3000000)return err('Classroom storage full.',409)
  if(upload)await bucket.put(upload.name,upload.f.stream(),{httpMetadata:{contentType:upload.f.type}})
  const saved=await bucket.put(key,JSON.stringify(state),{onlyIf:onlyIf(object)})
  if(!saved){if(upload)await bucket.delete(upload.name);return err('Another change arrived. Refresh and try again.',409)}
  if(removePhoto)await bucket.delete(removePhoto)
  return response
}
export default {async fetch(request,env){try{return await handle(request,env)}catch(e){console.error('FindIt',e.name);return err('Unable to complete this request. Refresh and try again.',500)}}}
