# EmailJS Templates

These files are ready to paste into your EmailJS template editor.

## Registration template

File: `email-templates/registration-template.html`

Suggested subject:

```text
New Ourtalento Application: {{first_name}} {{last_name}} - {{program}}
```

Variables used by the current registration form:

- `{{first_name}}`
- `{{last_name}}`
- `{{email}}`
- `{{whatsapp_number}}`
- `{{country}}`
- `{{program}}`
- `{{occupation}}`
- `{{referral}}`
- `{{about}}`

## Contact template

File: `email-templates/contact-template.html`

Suggested subject:

```text
New Contact Message From {{full_name}}
```

Variables used by the current contact form:

- `{{full_name}}`
- `{{email}}`
- `{{message}}`

## Setup notes

1. Create one EmailJS template for registration and one for contact.
2. Paste the matching HTML file into the EmailJS template body.
3. Use the suggested subject line or adjust it to your preference.
4. Keep your template variable names exactly the same as listed above, since the website already sends those names.
