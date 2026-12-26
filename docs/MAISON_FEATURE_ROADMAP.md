# Maison Tenacious — Experience & Relationship Roadmap

This is the approved priority order for Maison Tenacious customer-experience development. The order reflects the intended customer journey: identity first, recognition second, exclusivity and access next, then assisted shopping, gifting, and editorial storytelling.

| Priority | Feature | Purpose | Product direction |
|---:|---|---|---|
| 1 | Maison Passport | Customer identity and history | The customer's private Maison identity: membership record, discovery history, milestones, and account-linked progress. Privacy controls remain explicit. |
| 2 | Achievement Collection | Rewarding loyalty | A meaningful collection of earned achievements and milestones, connected to verified customer activity. It must not silently change VIP eligibility, loyalty rules, balances, or issue discounts/reward codes. |
| 3 | Inner Circle | Exclusivity | An invitation-led experience for eligible members, with clear eligibility and transparent invitation status. |
| 4 | First Access | Reward customer relationships | Give qualifying customers early access to selected launches, products, or experiences. Access windows and eligibility must be clearly communicated. |
| 5 | Personal Concierge | Intelligent shopping | A helpful Maison shopping assistant for product discovery, pairing suggestions, sizing/product questions, and considered recommendations; it must not invent stock, shipping, or order status. |
| 6 | Gifting Experience | Emotional connection | Thoughtful gifting flows such as gift messages, presentation options, scheduled delivery where supported, and recipient-friendly order handling. |
| 7 | Atelier Journal | Brand storytelling | Editorial stories about the Maison, design details, product inspiration, care, and the ideas behind each room. |

## Delivery principles

- Preserve the current product catalogue, product and variant identifiers, Printful mappings, prices, cart, checkout, payment integrations, and fulfilment behaviour unless separately approved.
- Keep Maison Passport and discovery history private by default. Record only deliberate, signed-in actions where appropriate; provide clear privacy controls.
- Distinguish verified purchases and completed customer actions from browsing or unverified claims.
- Do not change the existing VIP threshold (5 paid orders OR GHS 5,000 qualifying spend), qualifying-order rules, or existing loyalty calculations as part of this roadmap.
- Do not enable reward codes, automatic discounts, or new financial incentives until a separate margin policy is approved.
- Build each feature in small, testable increments, reusing existing account, language, and design systems rather than creating parallel systems.
- Keep features staged and non-production until their tests, privacy implications, operational dependencies, and release approvals are complete.

## Current implementation boundary

Maison Passport and its discovery-history foundation are already represented in the Maison House/Passport work. Achievement Collection should build on the existing Achievement Gallery rather than create a duplicate. Inner Circle, First Access, Personal Concierge, Gifting Experience, and Atelier Journal are roadmap priorities, not claims of completed functionality.

This document records product direction; it does not authorize a production merge, deployment, database migration, payment change, or change to loyalty/VIP policy.
