# WhatsApp page

<!-- doc-scope:start -->
Scope: The dashboard page where a business connects a WhatsApp number through Meta's Embedded Signup, sees and
disconnects it, sends a message and reads the message history: where the code lives, when the page and its
business-card action appear, the Embedded Signup flow in the browser, the StarChat routes and answers the page reads, and
what the Meta app must be configured with.
<!-- doc-scope:end -->

The page is `/whatsapp-cloud?id=<businessId>`. StarChat owns the channel: it holds the Meta app's secret, exchanges
the signup code, registers the number and stores the token. The browser never sees a token; it carries a
five-minute code and three identifiers from Meta's window to StarChat. The cross-repository brief and plan are
`~/hb/docs/briefs/2026-12-17-whatsapp-product-channel.md` and
`~/hb/docs/execution-plans/2026-12-17-whatsapp-product-channel.md` (stage 2, milestones M2.1 and M2.2). The MrZappa
page `/whatsappweb` is a different product and is not touched by this one.

## Where it lives

| Part | File |
|---|---|
| The page: views, signup, PIN dialog, disconnect, send form, history table (its panels carry `insights-ui`, `src/assets/style/insights.less`, for the button variants) | `src/components/WhatsappCloudApi.vue` |
| The routed wrapper | `src/views/WhatsappCloud.vue`, route `WhatsappCloud` in `src/router/index.js` (chunk `whatsapp`) |
| The flow without a screen: availability, the `message` listener, the pairing of the two halves, the reading of every answer, the SDK loader | `src/utils/WhatsappSignup.js` |
| The requests | `src/utils/WhatsappCloud.js` |
| The card's WhatsApp button, its statuses and the "Try the assistant in chat" menu entry | `whatsappButton`, `loadWhatsappStatuses` and `getMoreMenuItems` in `src/components/Businesses.vue`; `whatsappButtonState` in `src/utils/WhatsappSignup.js`; `TextChatWidget` with `hide-button` |
| Strings, 12 locales | `components.whatsappCloud.*` and `components.businesses.whatsapp*`, `tryChat` |
| Tests | `tests/unit/whatsappSignup.spec.js`, `tests/unit/whatsappCloudPage.spec.js`, `tests/unit/whatsappCloudLocales.spec.js` |

## When the channel exists

Availability is the server's configuration, not the dashboard's: test and production share the realm `mrcall0` and
the same dashboard code. The status route says `available: true` only on a StarChat that has the Meta settings, and
`channelAvailable` accepts nothing but that literal `true`.

- **Card button.** After the business list loads, `loadWhatsappStatuses` asks the status route for the first listed
  business; only when it says `available: true` does it ask for the others. A missing field (a StarChat without the
  channel, production included), any other value or a failed request draws no button, silently. Each card then shows
  one button outside "More actions", decided by `whatsappButtonState` from the status: `connect` ("Connect WhatsApp
  via Meta"), `locked` (no number and `planAllowed: false`: "Connect WhatsApp via Meta (from Starter)", disabled),
  `connected` (the number with a green dot) and `blocked` (a held number whose plan fell below Starter: the number
  with an amber dot and a tooltip that the assistant is paused). While disconnection is pending, the card
  keeps the number visible with an amber dot and the disconnection status. The button opens the status page.
  The plan rule is StarChat's (`planAllowed`, Starter and above). Status responses belong to the rendered business
  list, so an earlier page or search returning late cannot change the current cards.
- **Chat test.** "Try the assistant in chat" is an entry of "More actions"; it toggles the card's `TextChatWidget`,
  which is mounted with `hide-button` and exposes `toggleChat`.
- **Plan notice.** A page whose status has a number and `planAllowed: false` shows a warning that the number stays
  connected and messages are kept, but the assistant does not answer until the business is on Starter or above. A direct
  link for a business below Starter without a number shows the plan requirement and skips the Facebook SDK. The same
  message appears when StarChat refuses a signup with 403 `plan_required`.
- **Page.** Opened directly on a server that does not say `available: true`, or that says it without a usable
  `appId`, `configId` and `graphVersion`, the page shows a notice and nothing else: no Facebook script is requested
  and no button is drawn. A failed status request shows an error with a retry.

No `VUE_APP_*` value is involved: the Meta app id, the configuration id and the Graph version come from the status
route.

## Embedded Signup in the browser

Meta's reference is `developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup`, pages
`implementation`, `versions` and `version-5` (read 2026-12-17).

1. When the connect view is drawn, `loadFacebookSdk` adds `https://connect.facebook.net/en_US/sdk.js` and calls
   `FB.init({ appId, autoLogAppEvents: false, xfbml: false, version: graphVersion })`. A script that cannot be
   fetched (a content blocker) or does not initialise in 20 seconds leaves the button off and says so.
2. The click calls `launchEmbeddedSignup`, which registers the `message` listener and calls `FB.login` before
   returning, with nothing awaited in between: a browser opens a window only inside the gesture. The options are
   `config_id`, `response_type: 'code'`, `override_default_response_type: true` and
   `extras: { version: 'v5', features: [{ name: 'whatsapp_business_app_onboarding', enabled: false }] }`. Version 5
   offers by default to keep the number in the WhatsApp Business app (Meta's coexistence); StarChat registers the
   number for the Cloud API alone, so the offer is switched off.
3. The listener accepts an event only from `https://facebook.com` or one of its subdomains, and only of type
   `WA_EMBEDDED_SIGNUP`. A finish carries `phone_number_id`, `business_id` and the WhatsApp Business account, which
   version 5 sends as `messaging_account_ids` (an array; the first is used) and earlier versions as `waba_id`.
4. The SDK calls back when the window closes, with `authResponse.code` when the customer pressed Finish. The two
   halves are paired whatever their order; the late one has ten seconds after the callback.

| Outcome | What the page does |
|---|---|
| finish and code | posts them together to StarChat |
| `CANCEL` | says the window was left, with Meta's name of the step (`current_step`) |
| `ERROR`, then the window closed without a code | shows Meta's message, with its error code and session id as a reference |
| finish without a code (closed on the last screen without Finish) | asks to start again and press Finish |
| code without a finish in the grace time | posts nothing and asks to start again |
| finish with an account and no number (`account_only`) | says Meta shared the account without a number, asks to start again and add one |
| finish without a number or an account | asks to start again and add a number |
| a number that stays in the WhatsApp Business app | says such numbers cannot be connected yet |

Every outcome except a finished signup and a cancellation also shows a copyable diagnostic: the options given to
`FB.login` (is `config_id` present, `extras.version`, `features`), the names of what `FB.login` returned, the event
and the field NAMES of the last signup event, and one line per message received from a facebook.com origin (type,
event, field names). Values and the code are never shown. "no message from facebook.com received" with a code present
means Meta ran a plain Facebook Login: the Embedded Signup screens (business portfolio, WhatsApp account, number,
SMS code) never ran, which is a Meta-side matter (the configuration, or an app authorization that already exists),
not a page fault.

An `ERROR` event does not end the flow by itself, because the customer can go on in the window; a finish is never
replaced by a later event.

## StarChat routes

All under `VUE_APP_STARCHAT_URL` + `/mrcall/v1/mrcall0/whatsapp/cloud`, with the Firebase id token in the `auth`
header, through the shared Axios instance.

| Request | Use |
|---|---|
| `GET /status?businessId=` | `available`, `appId`, `configId`, `graphVersion`, `planAllowed`, `connected`, `connectionStatus`, `phoneNumberId`, `wabaId`, `phoneNumber`, `displayName`, `qualityRating` |
| `POST /signup` with `{businessId, code, wabaId, phoneNumberId, metaBusinessId?, existingPin?}` | completes the signup |
| `DELETE /credentials?businessId=` | disconnects the number, after a confirmation |
| `POST /send` with `{businessId, to, type, text}` or `{businessId, to, type: 'template', templateName, templateLanguage?}` | sends a message |
| `GET /messages?businessId=&contact=&limit=&offset=` | `{messages: [...]}`; the table reads `direction`, `contactName`, `contactNumber`, `messageType`, `text`, `status`, `errorTitle`, `errorCode`, `createdAt` (epoch milliseconds) |

Only `planAllowed: false` activates the Starter restriction. An older backend that omits the field
continues to use the ordinary connection states. The history route returns no total, so the table
announces one more page whenever a page comes back full.

A refusal is read by its name, in the body's `code` (or `error`, as the send route spells it):

| Answer to the signup | Page |
|---|---|
| 200 | re-reads the status and shows the number |
| 403 `plan_required` | shows the Starter requirement |
| Other 403 | explains that the action is unavailable for this assistant |
| 409 `phone_number_in_use`, `business_already_connected` | explains which; the customer starts over |
| 422 `code_exchange_failed`, `number_not_in_account` | explains which; the customer starts over |
| 422 `pin_required` | asks for the number's existing six-digit two-step PIN and posts the same body with `existingPin`; refused again, the dialog says the PIN was not accepted |
| 502 `subscribe_failed`, `register_failed`, `meta_unavailable` | explains which and offers to post the same body again, which the server resumes from the row it kept |
| 503 `not_configured` | the channel is not configured |
| no answer, or any 5xx | asks the status route first, because the signup may have finished after the answer was lost: if it reports connected with the same `phoneNumberId`, the page shows success; otherwise it offers to post the same body again |

The body is kept in memory until the server accepts it or refuses it for good; a reload loses it and the customer
starts again from Meta's window. `metaError` and `metaCode`, when the answer carries them, are shown under the
message.

A send refused with 409 `window_closed` is WhatsApp's 24-hour rule: the page explains it beside the form, with the
time of the contact's last message (`lastInboundAt`), and points to a template. A disconnect answered 502 means Meta
did not confirm: the page says the number is still held and re-reads the status.

The number's card is drawn while `connected` is true and also while `connectionStatus` is `restricted` or
`disconnecting`, with a warning and the disconnect button; `pending` belongs to the connect view, which completes it.

## What the Meta app needs

These are set in the Meta App Dashboard, by a person with access to the app; the dashboard code holds none of them.

- **Facebook Login for Business > Settings > Client OAuth settings**: `Client OAuth login`, `Web OAuth login`,
  `Enforce HTTPS`, `Embedded Browser OAuth Login`, `Use Strict Mode for redirect URIs` and
  `Login with the JavaScript SDK` set to Yes; the dashboard's origin (for test, `https://dashboard-test.mrcall.ai`)
  in the two fields Meta's guide calls **Allowed domains** and **Valid OAuth redirect URIs**. Meta returns the code
  and the session event only to a page whose domain is listed in both, and only over HTTPS.
- **Facebook Login for Business > Configurations**: a configuration with the login variation
  `WhatsApp Embedded Signup` (or the template "WhatsApp Embedded Signup Configuration With 60 Expiration Token").
  Its id is what StarChat returns as `configId`.
- Until the app has advanced access to `whatsapp_business_management` and `whatsapp_business_messaging`, the flow
  works only for people with a role on the app (**App roles > Roles**).

Each customer adds their own payment method to their WhatsApp Business account in Meta's WhatsApp Manager; the page
says so before and after connecting, because MrCall cannot pay Meta on a customer's behalf and, without a payment
method, Meta does not deliver messages the business starts (after a call, for example).
