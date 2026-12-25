/** The sign-in page of an online DM Hero. `message` is always one of our own sentences. */
export const LOGIN_PAGE = (message: string) => /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DM Hero</title>
<link rel="icon" type="image/png" href="/favicon.png">
<style>
  * { box-sizing: border-box }
  body { margin: 0; min-height: 100dvh; display: grid; place-items: center; padding: 24px; background: #15171c; color: #ece8df; font: 17px/1.5 system-ui, sans-serif }
  form { width: 100%; max-width: 340px; display: grid; gap: 14px }
  h1 { margin: 0 0 6px; font-size: 28px; font-weight: 650 }
  input, button { width: 100%; min-height: 50px; border-radius: 12px; font: inherit }
  input { padding: 0 16px; border: 1px solid #454a56; background: #1e2128; color: inherit }
  input:focus-visible, button:focus-visible { outline: 3px solid #e3b565; outline-offset: 2px }
  button { border: 0; background: #d9a441; color: #1b1406; font-weight: 650; cursor: pointer }
  p { margin: 0; color: #ffb4a2 }
</style>
</head>
<body>
<form method="post">
  <h1>DM Hero</h1>
  <input type="text" name="username" value="dm" autocomplete="username" hidden>
  <input type="password" name="password" aria-label="Password" placeholder="Password" autocomplete="current-password" required autofocus>
  ${message ? `<p role="alert">${message}</p>` : ''}
  <button>Sign in</button>
</form>
</body>
</html>`
