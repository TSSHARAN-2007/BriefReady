# Hosted authentication and email setup

The application code and organization database are ready, but a Supabase project owner must configure the hosted Auth mailer before new-user email verification and organization-code email can deliver to real users.

## Signup verification codes

In the Supabase Dashboard, open **Authentication → Email Templates → Confirm signup** and include the `{{ .Token }}` variable in the message body, for example:

```html
<h2>Verify your BriefReady account</h2>
<p>Enter this six-digit code to finish creating your account:</p>
<p style="font-size: 24px; font-weight: bold; letter-spacing: 4px">{{ .Token }}</p>
```

Configure a production SMTP provider under **Authentication → SMTP Settings**. Add the deployed site origin to Auth's allowed redirect URLs so password recovery can return to BriefReady.

Set the hosted password policy minimum to **4 characters** to match the signup form. Four-character passwords are weak; this setting applies to every account in the Supabase project.

## Organization join-code email

The `send-org-code` Edge Function is deployed with JWT verification enabled. Add these function secrets in **Edge Functions → Secrets**:

- `RESEND_API_KEY`: a Resend API key
- `BRIEFREADY_FROM_EMAIL`: a sender address verified with Resend, formatted as `BriefReady <team@your-verified-domain>`

The function emails the six-character code to the signed-in organization creator's own account address. If delivery fails, the app displays the code to the creator so the organization is still usable.

## Gemini

Set `GEMINI_API_KEY` in the Vercel backend environment. It is used for project analysis, OCR of scanned PDFs/images, and the floating help assistant. OCR is limited to 20 pages for scanned PDFs; selectable-text PDFs are extracted locally before analysis.

