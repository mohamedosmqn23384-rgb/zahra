# Zahra Sign Language — Build Plan

Status: research and interface foundation. No sign-language translation is currently claimed as working.

## Product goal

Build an accessible sign-language space inside Zahra. The first supported language is British Sign Language (BSL). The experience must eventually support both directions:

1. Signer to Zahra: camera input → visual pose/motion understanding → BSL interpretation → text/chat response.
2. Zahra to signer: Zahra response → BSL translation/planning → licensed signing animation → visible avatar.

A camera preview, hand-landmark display, fingerspelling classifier, or word lookup is not a complete sign-language translator. The interface must label each capability accurately.

## Non-negotiable principles

- Preserve the existing Zahra app, repository, data, and chat experience.
- Do not add paid APIs, subscriptions, hosting, or licences without Mohamed's explicit approval.
- Do not upload or record camera frames by default. Prefer on-device pose/hand/face feature extraction. If any later feature requires sending video, obtain clear, separate consent and explain retention.
- Do not infer a visitor's ethnicity, religion, gender, or appearance from their camera, voice, or location. Avatar appearance is an explicit user choice.
- BSL is a distinct language with its own grammar, regional variation, facial grammar, and non-manual features. Do not treat English word order or fingerspelling as full BSL.
- A Deaf BSL user/linguist must review signs, translations, and interaction design before public claims of accuracy.
- Provide captions, text fallback, adjustable playback speed, replay, pause, and clear error/uncertainty states.
- Never present the tool as a replacement for a qualified interpreter in legal, medical, emergency, or other high-stakes settings.

## Licensing and data due diligence (research checked 1 January 2027)

- University of East Anglia CWASA is a promising browser-based 3D signing engine. Its published conditions say the example pages are CC BY-SA, while the underlying software must be used unmodified on terms equivalent to CC BY-ND. Commercial support and additional avatar licensing enquiries go to cmp_virtualsigning@uea.ac.uk. Do not bundle, modify, self-host, or commercially integrate the engine or extra avatars until the precise rights are confirmed in writing.
- Kozha is a useful open-source technical reference, but its repository credits identify the BSL DictaSign corpus as CC BY-NC-SA 3.0. That is not suitable for a commercial Zahra product without separate permission. Do not copy its corpus or assume the repository's MIT code licence overrides third-party corpus and avatar licences.
- The BBC-Oxford BOBSL dataset requires a BBC terms-of-use agreement and explicitly says use is not permitted by commercial organisations. Do not use it to train or evaluate a commercial Zahra model unless the rights-holder grants separate written permission.
- Every dataset, sign clip, avatar, model weight, font, library, and translation resource must have a recorded source, version, licence, attribution, permitted purpose, and any consent/usage restrictions before inclusion.

## Delivery stages

### Stage 0 — Safe foundation
- Keep the existing camera preview local and opt-in.
- Keep the sign-language chooser, but label unsupported choices as planned rather than working.
- Keep a visible text and voice fallback.
- Provide an accessible status message and a clear camera-off control.
- Maintain a licence register for every external component and dataset.

### Stage 1 — BSL output prototype
- Obtain a commercially compatible BSL sign corpus or written permission for the intended use.
- Build a small, carefully reviewed phrase set first (greetings, introductions, help, common everyday questions).
- Connect it to a signing avatar whose engine, avatar model, and sign data are all licensed for Zahra's intended use.
- Show the English source text and the BSL phrase/coverage status; identify unsupported words honestly.
- Ask Deaf BSL reviewers to approve each phrase and regional variant before release.

### Stage 2 — BSL input prototype
- Start with on-device hand, body, and facial landmark extraction; avoid storing raw frames.
- Build a signer-consented dataset with explicit rights for commercial model training and testing.
- Start with a tightly scoped fingerspelling/isolated-sign research prototype. Do not label it continuous BSL translation.
- Evaluate signer-independent performance, left/right-handed signing, lighting, camera position, skin-tone range, and different devices.
- Show confidence and ask the signer to confirm uncertain results; never silently invent a translation.

### Stage 3 — Two-way conversation
- Connect the reviewed BSL input/output pipelines to Zahra chat.
- Preserve sign-language grammar and facial/non-manual information.
- Add turn-taking, playback controls, interruption, and text fallback.
- Conduct usability and accuracy testing with Deaf BSL users before public launch.

### Stage 4 — Other sign languages
- Add each language as its own project with its own community reviewers, corpus, grammar, regional variants, and licence review.
- Never assume BSL signs map directly to ASL, KSL, Somali Sign Language, or International Sign.

## Release gates

A feature is not marked ready until:
- Its data and software licences are documented and approved for the intended use.
- It has tests and a clear supported-vocabulary statement.
- Deaf signers have reviewed the actual output and interaction.
- Privacy behaviour is verified on the deployed site.
- Mobile performance and accessibility have been tested.
- The UI distinguishes supported, experimental, and unavailable features.

## Current implementation truth

The current Zahra sign room provides a language selector, optional local camera preview, voice/text fallback, appearance preferences, and a link to an external 3D avatar demonstration. It does not yet recognise signed input or generate animated sign-language replies. This status must remain explicit until those systems are genuinely integrated and tested.
