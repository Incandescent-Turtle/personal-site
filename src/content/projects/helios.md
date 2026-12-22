---
title: 'Helios'
description: 'A self-hosted platform where an AI agent can build and deploy financial apps. Winner of Chengdu80 2026.'
status: 'completed'
tags:
  - 'Hackathon'
  - 'AI agents'
  - 'Docker'
  - 'Fintech'
links:
  - label: 'Repository'
    url: 'https://github.com/ChloeHouvardas/helios'
  - label: "Queen's news article"
    url: 'https://www.cs.queensu.ca/news/2026/10/20/queens-computing-wins-at-chengdu-80-hackathon/'
---
*This article is under construction. This page is a very brief overview. More detailed information about the project and what I built (with some diagrams) will be coming soon.*

Helios is what me and my team of five built at Chengdu80, an 80-hour international fintech competition in Chengdu, China, in October 2026. We won first place.

## What it does

You describe the financial app you want, and an AI agent builds it. Helios provides tools for the AI to build the app, then checks the app, deploys it, and connects it to the other apps already running to receive and publish updates and share data.

The apps have AI agents inside them too, which is risky when money is involved. So the agents can propose actions, but ordinary code decides whether they are allowed. Anything suspicious, like a duplicate bill or a payee whose details have changed, is held for a person to review.

We demoed it live with three apps, using GLM-5.3 as the agent: one that follows up on overdue invoices, one that pays bills, and one that plans cash flow.

## What I worked on

I worked on the infrastructure that takes an app from code to running on the Helios server, and lets the apps work together:

- **Deployment:** an endpoint that takes an app, builds it on a shared base docker image, and runs it in its own Docker container, with nginx in front for routing.
- **Networking:** a Docker network that lets the apps communicate with each other directly.
- **Events:** a Redis event bus that apps subscribe to, so they can share resources and react to changes. For example, when the bill-paying app reschedules a bill, it can let the other apps know.
