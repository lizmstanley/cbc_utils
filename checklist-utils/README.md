## Checklist utilities

Participants share their count-day eBird checklists with the shared CBC eBird account. Accepting a shared checklist copies it into that account, and the link to the participant's original checklist is gone. This tool records the originals first.

`npm run pending` logs in to eBird as the shared account, reads every checklist under **Pending shared checklists** on https://ebird.org/mychecklists, pulls each one from the eBird API, and checks its species against the count form. It accepts nothing, and it logs out of eBird when done, even after an error.

### Setup

Needs Node 26 and Google Chrome.

```
npm install
cp sample.env .env   # then fill it in
```

### Run

```
npm run pending
```

A Chrome window opens: eBird's bot check turns away headless Chrome. The script waits 3 to 8 seconds between page loads.

It writes two CSVs to `output/`, stamped with the run time. Import them into the tracking spreadsheet.

`pending-checklists-<time>.csv`, one row per checklist:

| Column | Meaning |
|---|---|
| `checklist_id`, `checklist_url` | The participant's original checklist |
| `observer_name` | Checklist owner's eBird display name |
| `observer_ebird_user_id` | Owner's internal eBird id, such as `USER188296` |
| `observed_at`, `location`, `region`, `location_id` | When and where |
| `protocol`, `duration_hrs`, `distance_mi`, `num_observers`, `all_species_reported` | Effort |
| `num_taxa` | Entries on the checklist |
| `needs_documentation` | Species not on the form |
| `rare_on_form` | Form species marked `*` or `**` |
| `not_countable` | Slash, spuh, and hybrid entries the form has no line for |
| `count_missing_x` | Entries with X in place of a count |
| `api_error` | Why an eBird API call failed for this checklist (no species check then); the id, link, and owner are still recorded |

`pending-checklist-species-<time>.csv`, one row per entry, with the eBird name, the form line it matched, the count, and its status.

### The form

`form-species.ts` lists the 2026 count form's species by eBird species code. Subspecies groups, forms, and domestic types count as their species. The form's "Herring Gull" is eBird's American Herring Gull, "Common Redpoll" is Redpoll, and "Gull Species" is gull sp.

### Tests

```
npm test
```
