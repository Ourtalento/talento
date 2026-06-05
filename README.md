# Ourtalento

Talento is a Next.js application for the Ourtalento website and registration flow.

## Scripts

```bash
npm run dev
npm run build
npm run build:bunny
npm run deploy:bunny
npm run start
npm run lint
```

## Bunny CDN Deploy

The GitHub workflow at `.github/workflows/deploy-bunny.yml` builds a frontend-only static export and uploads `out/` to Bunny Storage through the HTTP API. Bunny then serves those files through the pull zone connected to the storage zone.

Create these GitHub Actions repository variables:

```text
BUNNY_STORAGE_ENDPOINT=https://storage.bunnycdn.com
BUNNY_STORAGE_ZONE_NAME=your-storage-zone-name
BUNNY_STORAGE_DESTINATION=
BUNNY_PULL_ZONE_ID=123456
NEXT_PUBLIC_BUNNY_CDN_BASE_URL=https://your-pull-zone.b-cdn.net
NEXT_PUBLIC_CALENDLY_URL=https://calendly.com/your-team/free-call
NEXT_PUBLIC_COMMUNITY_URL=https://example.com/community
NEXT_PUBLIC_TALENTO_BANK_NAME=Your Bank
NEXT_PUBLIC_TALENTO_ACCOUNT_NAME=Talento Learning Ltd
NEXT_PUBLIC_TALENTO_ACCOUNT_NUMBER=0000000000
NEXT_PUBLIC_TALENTO_WHATSAPP_NUMBER=2348000000000
NEXT_PUBLIC_EMAILJS_SERVICE_ID=service_xxxxxxxxx
NEXT_PUBLIC_EMAILJS_TEMPLATE_ID=template_xxxxxxxxx
NEXT_PUBLIC_EMAILJS_REGISTRATION_TEMPLATE_ID=template_xxxxxxxxx
NEXT_PUBLIC_EMAILJS_CONTACT_TEMPLATE_ID=template_xxxxxxxxx
NEXT_PUBLIC_EMAILJS_PUBLIC_KEY=xxxxxxxxxxxxxxxx
```

Create these GitHub Actions repository secrets:

```text
BUNNY_STORAGE_ACCESS_KEY=your-storage-zone-password
BUNNY_API_KEY=your-bunny-account-api-key
```

`BUNNY_API_KEY` and `BUNNY_PULL_ZONE_ID` are only needed for cache purging. The static Bunny deploy excludes Next server routes such as `/api`, `/dashboard`, `/admin`, and auth pages; those routes still require `npm run start` on a Next-capable host.

## Notes

- The app uses the Next.js App Router under `src/app`.
- Shared UI lives in `src/components`.
- Route view composition lives in `src/views`.
- Public EmailJS variables should use the `NEXT_PUBLIC_` prefix.
