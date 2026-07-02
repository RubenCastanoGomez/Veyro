# Public Routes

The public website uses independent pages instead of same-page anchor sections.

## Routes

- `/` - main landing page
- `/about` - what Veyro is, who it serves and what problem it solves
- `/how-it-works` - request-to-completion operating model
- `/contact` - demo/contact form
- `/login` - platform access
- `/privacy` - legal placeholder
- `/terms` - legal placeholder

## Navigation

`src/features/public-site/public-layout.tsx` provides:

- Sticky Liquid Glass navbar
- Desktop horizontal navigation
- Mobile drawer with Escape close and basic focus trapping
- Language selector
- Login CTA

The navbar links to real pages, not `#about`, `#how-it-works` or `#contact`.

## Contact Form

The contact form validates required fields locally and opens an email draft with `mailto:`. There is no email backend yet, and the UI states this clearly.
