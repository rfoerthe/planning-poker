# Project Overview

## Executive Summary

Planning Poker is a free, open-source web application that helps Agile and Scrum teams estimate user stories collaboratively. A moderator creates an estimation session, shares an invite link, and team members vote using configurable card decks. Votes stay hidden in the UI until the moderator or the round timer reveals them, helping reduce anchoring bias and encouraging independent estimation.

## Why This Project Exists

Agile teams need a fast, accessible way to estimate work during refinement or planning ceremonies. Planning Poker provides a lightweight browser-based workflow that avoids requiring participants to install a dedicated app or coordinate cards outside the meeting.

The project is intended to:

- Support distributed teams during estimation conversations.
- Make voting status visible without revealing estimates too early.
- Let moderators quickly restart rounds and remove inactive participants.
- Offer common estimation systems such as Fibonacci, short Fibonacci, T-shirt sizing, and custom cards.
- Provide an open-source implementation that contributors can inspect, extend, and deploy.

## What The Product Does

Planning Poker allows users to:

- Create an estimation session.
- Select a card configuration.
- Join an existing session through an invite flow.
- Vote on an estimate.
- See who has voted before results are revealed.
- Reveal all submitted estimates.
- Review a revealed numeric round through median, nearest card, average, range, vote distribution, consensus rating, and highlighted outliers.
- Review a revealed T-shirt round through median size, effort range, and consensus rating.
- Look up how each result figure was calculated.
- Run an optional round timer that reveals the votes when it expires.
- Tell present participants apart from entries whose browser is gone.
- Reset a session for the next story.
- Change the own display name during a session.
- Remove participants from a session.
- Delete sessions when they are no longer needed.
- Rejoin recent sessions from local browser history.

## Product Scope

### In Scope

- Browser-based Scrum planning poker sessions.
- Real-time session and player updates through Firestore.
- Moderator and optional member-managed session controls.
- German UI with bundled i18next resources.
- Light, dark, and system theme preferences.
- Local browser cache of recently joined games.
- Firebase Hosting deployment.
- Docker image build and Nginx serving path.

### Out of Scope

- Native mobile applications.
- User accounts and authentication.
- Long-term historical reporting.
- Payment, subscription, or organization management.
- Full project management system integration.

### Future Enhancements

- Export options for voting results.
- Voting history across rounds.
- User story title or description entry.
- Release automation and generated changelogs.

## Target Audiences

### End Users

Scrum team members, product owners, Scrum Masters, engineering managers, and other contributors who participate in estimation sessions.

### Moderators

Session facilitators who create sessions, invite participants, reveal votes, reset rounds, remove participants, and delete completed sessions.

### Developers

New and existing contributors who need to understand the React, TypeScript, Vite, Firebase, and testing structure before making changes.

### External Stakeholders

Project sponsors, open-source users, and evaluators who need to understand the product value, operational model, and deployment approach.

## Goals And Success Criteria

| Goal                          | Success Criteria                                                               | Measurement                                   |
| ----------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------- |
| Fast session startup          | A moderator can create and share a session in under one minute.                | Manual UX check, user feedback                |
| Clear voting workflow         | Participants understand when to vote, wait, and review revealed cards.         | User feedback, support issues                 |
| Reliable real-time sync       | Session and player state updates appear without manual refresh.                | Functional testing, Firestore stream behavior |
| Contributor-friendly codebase | New developers can install, test, and build locally using documented steps.    | Onboarding feedback, CI pass rate             |
| Maintainable releases         | Pull requests run formatting, lint, type, test, and build checks before merge. | GitHub Actions results                        |

## Key Terms

| Term             | Definition                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Game             | A Planning Poker estimation session stored as a Firestore `games` document.                                                     |
| Player           | A participant stored under a game's `players` subcollection.                                                                    |
| Moderator        | The user who created the session, or another participant if member management is enabled.                                       |
| Card deck        | The configured set of estimation values available in a game.                                                                    |
| Reveal           | The moderator action that exposes all submitted votes.                                                                          |
| Reset            | The moderator action that clears player votes for the next estimation round.                                                    |
| Consensus status | A rating of how far apart the submitted cards of a revealed round are.                                                          |
| Round timer      | An optional countdown started by a moderator that reveals the round when it expires.                                            |
| Presence         | A recent browser heartbeat, shown as a green dot on the participant card; the current browser always marks its own card active. |
| Outlier          | A numeric vote at least two card positions away from the median rank, reported when at least three numeric estimates exist.     |

## Open Questions

- `[Placeholder: Confirm whether "game" or "session" should be the preferred product term in user-facing copy.]`
- `[Placeholder: Define a data retention policy; sessions currently remain until explicitly deleted.]`
- `[Placeholder: Confirm supported browsers and minimum device requirements.]`
- `[Placeholder: Confirm stakeholder reporting needs, if any.]`
