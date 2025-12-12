## What is it
A deep research demo for the real estate industry showing a homepage for the potential buyers and a dashboard page for the agent who can see their clients on the left side in a sidebar grouped by the status of their new lead and then a bunch of information. Information as they get enriched as they come through and then a timeline of all the actions that have happened with that lead. On the right side, you can use a little Cursor like copilot that streams in chats about what stuff you could generate. But off the bat, as soon as we get their email, we go and generate a dossier or basically a report. They got a bunch of research. And ping the agent and tell them what they should do.

## How it works
Potential buyers go to a website, they see a listing that they're interested in for a house. They click on it to like it. Once they click "like it," it asks them to enter their email if they want a full CMA on the back end for the realtor. That kicks off a deep research that uses a mix of OSINT tools and Gemini data.

## Requirements:
### Buyer:
- [x] Funnel for site with listings
- [x] Enter email/phone number
- [ ] Fills out the fields if posssible
- [ ] Uses nonce so they dont have to enter anything to begin with
### Seller:
- [ ] Creates a research dossier about that lead
  - [ ] First, Last
  - [ ] Spouse
  - [ ] Place of work
  - [ ] Current properties
  - [ ] First time buyer?
  - [ ] Associated businesses
  - [ ] OSINT flexxxxx
  - [ ] Generate a signal based on assets (do they got it like that?)
  - [ ] # of Kids, kids ages to assume BR / BR
  - [ ] Current schooling
  - [ ] Social
    - [ ] Recent posts
    - [ ] Scan these to see where they go

## Non-Functional Requirements
- Needs to look modern af (XAI site)
- Needs to be fast
- Needs to work on phone
- INclude the 2 C's for each lead (compliment, common ground)
- Figure out how to meet 4-15 new ppl
- figure out how to msg them right after iwthin 7.5 mins

## Appetite
2d, 1d functionality, 1d fashion

## Tech
- Next.js 15 (App Router)
- Drizzle ORM + PostgreSQL
- Tailwind CSS

## Database Setup

1. **Install Dependencies**
```bash
bun install
```

2. **Configure Neon**
Create a Neon Postgres database and set your environment variables in `.env.local`:
```bash
# Used by the app at runtime (Neon connection string)
DATABASE_URL=postgresql://<user>:<password>@<host>/<db>?sslmode=require

# Preferred for drizzle-kit (direct/unpooled connection string for schema push/migrations)
DATABASE_URL_UNPOOLED=postgresql://<user>:<password>@<host>/<db>?sslmode=require
```

3. **Push Schema**
Apply the schema to your Neon database:
```bash
bunx drizzle-kit push
```

4. **Development**
Queries are located in `src/db/queries.ts`. Schema definitions are in `src/db/schema/`.

