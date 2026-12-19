/**
 * Meta's Embedded Signup as the WhatsApp page runs it, and the reading of StarChat's answers to it. No Vue and no
 * request here: the page (src/components/WhatsappCloudApi.vue) owns the screen, src/utils/WhatsappCloud.js the calls.
 *
 * WHAT THE FLOW IS. The customer presses a button; Meta's JavaScript SDK opens a window where they sign in with
 * Facebook, choose a WhatsApp Business account and verify a phone number. Two things come back, by two roads:
 *   - the window posts `message` events of type WA_EMBEDDED_SIGNUP to this page, the last of which names the number
 *     and the account (FINISH), or the screen the customer left at (CANCEL), or an error they were shown (ERROR);
 *   - the SDK calls the function given to FB.login once the window is closed, with a `code` when the customer
 *     pressed Finish. The code lives five minutes and StarChat exchanges it: no token ever reaches the browser.
 * Neither half is enough alone, and neither is promised to arrive first, so both are collected and one outcome is
 * decided from the pair.
 *
 * Meta's reference, read 2026-12-17: developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup
 * (pages `implementation`, `versions` and `version-5`).
 */

export const SDK_URL = 'https://connect.facebook.net/en_US/sdk.js'
export const SIGNUP_EVENT_TYPE = 'WA_EMBEDDED_SIGNUP'
/** How long the half that is late may still arrive after the SDK has reported the window closed. */
export const SESSION_GRACE_MS = 10000

const text = (value) => (typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '')

/**
 * Whether the server offers the channel. Only an explicit `available: true` counts: a StarChat that predates the
 * channel answers the status route without the field, and production has no Meta configuration, so anything else
 * (a missing field, a string, an error turned into `null`) keeps the menu entry and the page's flow away.
 */
export function channelAvailable (status) {
  return Boolean(status) && typeof status === 'object' && status.available === true
}

/**
 * What the SDK and FB.login need, from the status route: the Meta app, the Facebook Login for Business configuration
 * and the Graph version, or null when one is missing or malformed. The SDK throws on a version it cannot read, and a
 * login without a configuration id opens an ordinary Facebook login, so a partial answer is no answer.
 */
export function signupSettings (status) {
  if (!channelAvailable(status)) return null
  const appId = text(status.appId)
  const configId = text(status.configId)
  const graphVersion = text(status.graphVersion)
  if (!/^\d+$/.test(appId) || !/^\d+$/.test(configId) || !/^v\d+\.\d+$/.test(graphVersion)) return null
  return { appId, configId, graphVersion }
}

/**
 * Whether a `message` event's origin is Facebook's. Meta's sample tests `origin.endsWith('facebook.com')`, which
 * `https://notfacebook.com` passes; this asks for https and for facebook.com itself or one of its subdomains.
 */
export function isFacebookOrigin (origin) {
  let url
  try { url = new URL(origin) } catch { return false }
  return url.protocol === 'https:' && (url.hostname === 'facebook.com' || url.hostname.endsWith('.facebook.com'))
}

/** An account id inside `messaging_account_ids`, which is a list of ids; an object carrying `id` is read too. */
function accountId (entry) {
  if (entry && typeof entry === 'object') return text(entry.id)
  return text(entry)
}

/**
 * What a message from Facebook's origin looked like, for the operator to copy when a signup fails: the origin's host,
 * the `type` and `event` names and the NAMES of the fields in `data`. Never a value, and never the code.
 */
export function describeMessage (event) {
  if (!event || !isFacebookOrigin(event.origin)) return null
  let body = event.data
  let json = true
  if (typeof body === 'string') {
    try { body = JSON.parse(body) } catch { body = null; json = false }
  }
  const host = new URL(event.origin).hostname
  if (!json || !body || typeof body !== 'object') return `${host}: not a JSON object`
  const data = body.data && typeof body.data === 'object' ? Object.keys(body.data).sort().join(',') : (body.data === undefined ? 'no data' : typeof body.data)
  const safe = (v) => (typeof v === 'string' ? v.slice(0, 60) : typeof v)
  return `${host}: type=${safe(body.type)} event=${safe(body.event)} data=[${data}] top=[${Object.keys(body).sort().join(',')}]`
}

/** What was passed to FB.login, as names and the fixed settings (the configuration id is a public identifier, not a secret). */
export function describeOptions (options) {
  const o = options || {}
  const extras = o.extras && typeof o.extras === 'object' ? o.extras : {}
  const features = Array.isArray(extras.features) ? extras.features.map((f) => `${f && f.name}:${f && f.enabled}`).join(',') : 'none'
  return `options: config_id=${o.config_id ? 'yes' : 'MISSING'} response_type=${o.response_type} extras.version=${extras.version} features=[${features}]`
}

/** The names, not the values, of what FB.login handed back. */
export function describeLogin (response) {
  if (!response || typeof response !== 'object') return `login: ${response === null ? 'null' : typeof response}`
  const auth = response.authResponse && typeof response.authResponse === 'object' ? Object.keys(response.authResponse).sort().join(',') : 'none'
  return `login: status=${typeof response.status === 'string' ? response.status.slice(0, 30) : typeof response.status} authResponse=[${auth}]`
}

/**
 * One `message` event read as a signup event, or null for anything else: another origin, the SDK's own non-JSON
 * messages, another type, an event name this page does not know.
 *
 * A finish carries the number's id, the WhatsApp Business account's id and the business portfolio's id. Version 5
 * names the account in `messaging_account_ids` (an array) where earlier versions sent `waba_id`; both are read.
 * `onBusinessApp` marks a number that stays in the WhatsApp Business app (Meta's coexistence), which StarChat's
 * signup does not onboard.
 */
export function readSignupEvent (event) {
  if (!event || !isFacebookOrigin(event.origin)) return null
  let body = event.data
  if (typeof body === 'string') {
    try { body = JSON.parse(body) } catch { return null }
  }
  if (!body || typeof body !== 'object' || body.type !== SIGNUP_EVENT_TYPE) return null
  const name = text(body.event)
  const data = body.data && typeof body.data === 'object' ? body.data : {}
  if (name === 'CANCEL') return { kind: 'cancel', step: text(data.current_step) }
  if (name === 'ERROR') {
    return {
      kind: 'error',
      message: text(data.error_message),
      reference: [text(data.error_code) || text(data.error_id), text(data.session_id)].filter(Boolean).join(' / ')
    }
  }
  if (name.startsWith('FINISH')) {
    const accounts = Array.isArray(data.messaging_account_ids) ? data.messaging_account_ids : []
    return {
      kind: 'finish',
      name,
      fields: Object.keys(data).sort().join(','),
      onBusinessApp: data.is_on_biz_app === true || name === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
      phoneNumberId: text(data.phone_number_id),
      wabaId: text(data.waba_id) || accountId(accounts[0]) || accountId(Array.isArray(data.waba_ids) ? data.waba_ids[0] : null),
      metaBusinessId: text(data.business_id)
    }
  }
  return null
}

/** The options of FB.login for Embedded Signup version 5, as Meta's `implementation` and `version-5` pages give them. */
export function loginOptions (configId) {
  return {
    config_id: configId,
    response_type: 'code',
    override_default_response_type: true,
    extras: {
      version: 'v5',
      // Version 5 offers by default to keep the number in the WhatsApp Business app. StarChat registers the number
      // for the Cloud API alone, which such a number must not go through, so the offer is switched off.
      features: [{ name: 'whatsapp_business_app_onboarding', enabled: false }]
    }
  }
}

/** The outcome of a window that closed, from the two halves: `login` is what FB.login reported, `session` the last event. */
function outcomeOf (login, session, waited) {
  const r = outcomeCore(login, session, waited)
  return r && r.outcome !== 'finished' && r.outcome !== 'cancelled' ? { ...r, diagnostic: diagnosticOf(login, session) } : r
}

function diagnosticOf (login, session) {
  const lines = [login.options || 'options: unknown', login.description || 'login: none']
  if (session && session.kind === 'finish') lines.push(`last signup event: ${session.name} data=[${session.fields}]`)
  lines.push(...(login.seen && login.seen.length ? login.seen.map((m) => `message ${m}`) : ['no message from facebook.com received']))
  return lines.join('\n')
}

function outcomeCore (login, session, waited) {
  if (login.code) {
    if (session && session.kind === 'finish') {
      if (session.onBusinessApp) return { outcome: 'business_app_number' }
      if (session.wabaId && !session.phoneNumberId) return { outcome: 'account_only' }
      if (!session.phoneNumberId || !session.wabaId) return { outcome: 'no_number' }
      return {
        outcome: 'finished',
        code: login.code,
        phoneNumberId: session.phoneNumberId,
        wabaId: session.wabaId,
        metaBusinessId: session.metaBusinessId
      }
    }
    // a code and no finish yet: the event may still be on its way
    return waited ? { outcome: 'no_session' } : null
  }
  if (session && session.kind === 'finish') return { outcome: 'no_code' }
  if (session && session.kind === 'cancel') return { outcome: 'cancelled', step: session.step }
  if (session && session.kind === 'error') return { outcome: 'meta_error', message: session.message, reference: session.reference }
  return waited ? { outcome: 'cancelled', step: '' } : null
}

/**
 * Opens Meta's window and resolves with what came of it. Called from the click itself: the listener is registered
 * and FB.login called before this function returns, with nothing awaited in between, because a browser opens a
 * window only inside the gesture that asked for it.
 *
 * Resolves, never rejects, with one of:
 *   { outcome: 'finished', code, phoneNumberId, wabaId, metaBusinessId }   the pair to post to StarChat
 *   { outcome: 'cancelled', step }          the customer left; `step` is Meta's name of the screen, or ''
 *   { outcome: 'meta_error', message, reference }   Meta showed the customer an error and they closed the window
 *   { outcome: 'no_code' }                  closed on the last screen without pressing Finish: assets exist, no code
 *   { outcome: 'no_session' }               a code and no finish event within the grace time
 *   { outcome: 'account_only' }             a finish that shares the account and no number
 *   { outcome: 'no_number' }                a finish without a number and without an account
 * Every outcome but `finished` and `cancelled` also carries `diagnostic`: lines of event names and field NAMES.
 *   { outcome: 'business_app_number' }      a number that stays in the WhatsApp Business app
 *   { outcome: 'sdk_error' }                FB.login itself threw
 *   { outcome: 'abandoned' }                `cancel()` was called (the page was left)
 *
 * An ERROR event does not end the flow: the customer can go on in the window after it, so only the closing of the
 * window, which is when the SDK calls back, decides. A finish is never replaced by a later event.
 */
export function launchEmbeddedSignup ({ FB, configId, target = window, graceMs = SESSION_GRACE_MS }) {
  let session = null
  let login = null
  let timer = null
  let done = false
  const seen = []
  let resolve
  const promise = new Promise((r) => { resolve = r })

  function settle (result) {
    if (done || !result) return
    done = true
    if (timer) clearTimeout(timer)
    target.removeEventListener('message', onMessage)
    resolve(result)
  }
  function onMessage (event) {
    const seenLine = describeMessage(event)
    if (seenLine && seen.length < 20) seen.push(seenLine)
    const read = readSignupEvent(event)
    if (!read) return
    if (read.kind === 'finish' || !session || session.kind !== 'finish') session = read
    if (login) settle(outcomeOf(login, session, false))
  }

  target.addEventListener('message', onMessage)
  try {
    // A plain function: the SDK refuses an async one as its callback.
    const options = loginOptions(configId)
    FB.login((response) => {
      if (done || login) return
      const code = response && response.authResponse ? text(response.authResponse.code) : ''
      login = { code, description: describeLogin(response), options: describeOptions(options), seen }
      settle(outcomeOf(login, session, false))
      if (!done) timer = setTimeout(() => settle(outcomeOf(login, session, true)), graceMs)
    }, options)
  } catch (error) {
    console.error('FB.login failed:', error)
    settle({ outcome: 'sdk_error' })
  }
  return { promise, cancel: () => settle({ outcome: 'abandoned' }) }
}

/** The body of `POST .../whatsapp/cloud/signup` for a finished flow; `existingPin` only when the server asked for it. */
export function signupRequest (businessId, finished, existingPin) {
  const body = {
    businessId,
    code: finished.code,
    wabaId: finished.wabaId,
    phoneNumberId: finished.phoneNumberId
  }
  if (finished.metaBusinessId) body.metaBusinessId = finished.metaBusinessId
  if (existingPin) body.existingPin = existingPin
  return body
}

export const isPin = (value) => /^\d{6}$/.test(text(value))

/** The machine-readable name StarChat gives a refusal: `code` on the signup routes, `error` on the send route. */
function answerCode (error) {
  const body = error && error.response ? error.response.data : null
  if (!body || typeof body !== 'object') return ''
  return text(body.code) || text(body.error)
}

/** Meta's own words inside a refusal, when StarChat relays them. */
function metaDetail (error) {
  const body = error && error.response ? error.response.data : null
  if (!body || typeof body !== 'object') return ''
  const title = text(body.metaError)
  const code = text(body.metaCode)
  return title && code ? `${title} (${code})` : title || code
}

/**
 * StarChat's refusals of the signup, each with the message that explains it (a key under
 * `components.whatsappCloud.answer`) and what the page offers next: `pin` asks for the number's existing two-step
 * PIN and posts the same request with it, `retry` posts the same request again (the server resumes from the row it
 * kept), nothing means the customer starts over from Meta's window.
 */
const SIGNUP_ANSWERS = {
  phone_number_in_use: { key: 'phoneNumberInUse' },
  business_already_connected: { key: 'businessAlreadyConnected' },
  code_exchange_failed: { key: 'codeExchangeFailed' },
  number_not_in_account: { key: 'numberNotInAccount' },
  pin_required: { key: 'pinRequired', next: 'pin' },
  subscribe_failed: { key: 'subscribeFailed', next: 'retry' },
  register_failed: { key: 'registerFailed', next: 'retry' },
  meta_unavailable: { key: 'metaUnavailable', next: 'retry' },
  not_configured: { key: 'notConfigured' },
  plan_required: { key: 'planRequired' }
}

/** A failed signup request as `{ key, next, status, detail }`; a 401 never reaches here (the interceptor ends the session). */
export function signupFailure (error) {
  const status = error && error.response ? error.response.status : 0
  const known = SIGNUP_ANSWERS[answerCode(error)]
  const base = { next: null, status, detail: metaDetail(error) }
  if (known) return { ...base, ...known }
  if (!status) return { ...base, key: 'network', next: 'retry' }
  if (status === 403) return { ...base, key: 'forbidden' }
  if (status === 503) return { ...base, key: 'notConfigured' }
  return { ...base, key: 'unknown' }
}

/**
 * Whether a failed signup POST may have connected the number all the same: the answer never came (no response, a
 * timeout) or the server failed (5xx). The server finishes the signup even when the answer is lost, and the code in
 * the request is spent, so the page asks the status route before it shows a failure.
 */
export function signupMayHaveSucceeded (error) {
  const status = error && error.response ? Number(error.response.status) : 0
  return !status || status >= 500
}

/** Whether the status route says the number the signup named is connected for the business. */
export function signupConfirmed (status, body) {
  if (!status || typeof status !== 'object' || status.connected !== true) return false
  const wanted = body && body.phoneNumberId ? text(body.phoneNumberId) : ''
  return !wanted || text(status.phoneNumberId) === wanted
}

/**
 * A failed send as `{ key, lastInboundAt, reason }`, keys under `components.whatsappCloud.send`. `windowClosed` is
 * WhatsApp's 24-hour rule: a free-form message is allowed only within 24 hours of the contact's last message, and
 * StarChat says when that was.
 */
export function sendFailure (error) {
  const code = answerCode(error)
  const body = error && error.response && typeof error.response.data === 'object' ? error.response.data || {} : {}
  if (code === 'window_closed') {
    const at = Number(body.lastInboundAt)
    return { key: 'windowClosed', lastInboundAt: Number.isFinite(at) && at > 0 ? at : null, reason: '' }
  }
  if (code === 'credentials_inactive' || code === 'credentials_not_found') return { key: 'notConnected', lastInboundAt: null, reason: '' }
  const reason = metaDetail(error)
  return { key: reason ? 'refused' : 'failed', lastInboundAt: null, reason }
}

/**
 * The history route returns a page and no total. The table is told there is one more page whenever the page came
 * back full, which is the most that can be known without asking for the next one.
 */
export function historyTotal (offset, rows, received) {
  return received >= rows ? offset + rows + 1 : offset + received
}

let sdkLoad = null
let sdkKey = ''

/**
 * Loads Meta's JavaScript SDK once and initialises it for this app, resolving with `FB`. Rejects when the script
 * cannot be fetched (a content blocker is the usual reason) or does not initialise in time; the next call tries
 * again. The script is added only by the WhatsApp page of a server that offers the channel, so no other page and no
 * other environment ever contacts Facebook.
 */
export function loadFacebookSdk ({ appId, graphVersion }, { win = window, doc = document, timeoutMs = 20000 } = {}) {
  const key = `${appId}:${graphVersion}`
  if (sdkLoad && sdkKey === key) return sdkLoad
  sdkKey = key
  sdkLoad = new Promise((resolve, reject) => {
    let timer = null
    const fail = (reason) => {
      if (timer) clearTimeout(timer)
      sdkLoad = null
      reject(new Error(reason))
    }
    const init = () => {
      if (timer) clearTimeout(timer)
      try {
        // No automatic event logging and no plugin parsing: the page uses the SDK for FB.login alone.
        win.FB.init({ appId, autoLogAppEvents: false, xfbml: false, version: graphVersion })
        resolve(win.FB)
      } catch (error) {
        console.error('FB.init failed:', error)
        fail('facebook_sdk_init_failed')
      }
    }
    if (win.FB && typeof win.FB.init === 'function') {
      init()
      return
    }
    win.fbAsyncInit = init
    const script = doc.createElement('script')
    script.src = SDK_URL
    script.async = true
    script.defer = true
    script.crossOrigin = 'anonymous'
    script.onerror = () => {
      script.remove()
      fail('facebook_sdk_unreachable')
    }
    timer = setTimeout(() => {
      script.remove()
      fail('facebook_sdk_timeout')
    }, timeoutMs)
    doc.head.appendChild(script)
  })
  return sdkLoad
}

/** The current usable or held number. Pending signup remains part of the signup flow. */
export function whatsappNumberState (status) {
  if (status?.connected === true) return 'connected'
  const state = status?.connectionStatus
  return state === 'restricted' || state === 'disconnecting' ? state : ''
}

/**
 * What the business card's WhatsApp button shows, from StarChat's status of the business. The plan rule is the
 * server's (`planAllowed`: Starter and above), never guessed from the template here.
 *   - `hidden`: the server does not offer the channel, or its answer is unreadable;
 *   - `connected`: a number serves the business and its plan allows it;
 *   - `held`: StarChat holds the number while disconnection is in progress;
 *   - `blocked`: a connected number's plan is below Starter: the assistant is paused, the number is kept;
 *   - `locked`: no number and the plan is below Starter: the entry is shown and cannot be selected;
 *   - `connect`: no number, the plan allows it.
 */
export function whatsappButtonState (status) {
  if (!channelAvailable(status)) return { kind: 'hidden', phoneNumber: '' }
  const planAllowed = status.planAllowed !== false
  const numberState = whatsappNumberState(status)
  if (!numberState) return { kind: planAllowed ? 'connect' : 'locked', phoneNumber: '' }
  const phoneNumber = text(status.phoneNumber)
  if (numberState !== 'connected') return { kind: 'held', phoneNumber, numberState }
  return { kind: planAllowed ? 'connected' : 'blocked', phoneNumber }
}

/** Whether StarChat reports that the business is below the plan required for WhatsApp. */
export function planBlocksNumber (status) {
  return Boolean(status) && typeof status === 'object' && status.planAllowed === false
}
