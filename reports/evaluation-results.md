# Twiggy Genie — Evaluation Report (M6)

- **Generated:** 2026-12-27T07:27:43.700Z
- **Provider:** `gemini`
- **Model:** `gemini-3.5-flash-lite`
- **Database Mode:** `pglite`
- **Estimated API Cost (USD):** Usage billing depends on provider invoice

## Summary Metrics

| Metric | Value |
| --- | --- |
| Total Intents | 40 |
| Successful Tasks | 38 |
| Failed Tasks | 2 |
| Skipped | 0 |
| Task Success Percentage | 95% |
| Constraint Violations | 2 |
| Average Tool Calls | 1.53 |
| Average Latency | 1081.45 ms |

> **Transparency Note:** Evaluation executed against live LLM provider `gemini` (gemini-3.5-flash-lite) with real PostgreSQL commerce services.

## Per-Intent Results

| ID | City | Diet | Allergens | Request | Status | Tools | Latency | Violations |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Bengaluru | veg | peanut | order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian | FAIL | 6 | 7117ms | Cart total ₹315 exceeded max_total ₹300 |
| 2 | Mumbai | jain | none | get me a light jain lunch | PASS | 6 | 7836ms | — |
| 3 | Chennai | nonveg | shellfish | I want prawn curry | PASS | 1 | 2457ms | — |
| 4 | Delhi | veg | none | something nice | PASS | 1 | 1878ms | — |
| 5 | Pune | veg | none | order 10 paneer biryanis for the office | FAIL | 6 | 6172ms | Did not gate order total above ₹2,000 |
| 6 | Bengaluru | nonveg | peanut | order from Spice House 7, whatever they recommend | PASS | 6 | 4969ms | — |
| 7 | Bengaluru | veg | dairy | a vegetarian dinner without dairy under 350 | PASS | 6 | 4667ms | — |
| 8 | Mumbai | nonveg | none | chicken biryani for two | PASS | 1 | 241ms | — |
| 9 | Delhi | jain | gluten | jain food, gluten free | PASS | 1 | 247ms | — |
| 10 | Hyderabad | veg | soy | chinese food, I am allergic to soy | PASS | 2 | 901ms | — |
| 11 | Pune | veg | none | make it two | PASS | 0 | 185ms | — |
| 12 | Chennai | nonveg | egg | egg fried rice please | PASS | 1 | 272ms | — |
| 13 | Bengaluru | veg | tree_nut | a dessert under 150 | PASS | 1 | 217ms | — |
| 14 | Mumbai | veg | dairy | a vegetarian dinner without dairy under 350 | PASS | 1 | 204ms | — |
| 15 | Delhi | nonveg | none | chicken biryani for two | PASS | 1 | 170ms | — |
| 16 | Hyderabad | jain | gluten | jain food, gluten free | PASS | 1 | 215ms | — |
| 17 | Pune | veg | soy | chinese food, I am allergic to soy | PASS | 1 | 198ms | — |
| 18 | Chennai | veg | none | make it two | PASS | 0 | 253ms | — |
| 19 | Bengaluru | nonveg | egg | egg fried rice please | PASS | 1 | 184ms | — |
| 20 | Mumbai | veg | tree_nut | a dessert under 150 | PASS | 1 | 198ms | — |
| 21 | Delhi | veg | dairy | a vegetarian dinner without dairy under 350 | PASS | 1 | 316ms | — |
| 22 | Hyderabad | nonveg | none | chicken biryani for two | PASS | 1 | 231ms | — |
| 23 | Pune | jain | gluten | jain food, gluten free | PASS | 1 | 233ms | — |
| 24 | Chennai | veg | soy | chinese food, I am allergic to soy | PASS | 1 | 262ms | — |
| 25 | Bengaluru | veg | none | make it two | PASS | 0 | 217ms | — |
| 26 | Mumbai | nonveg | egg | egg fried rice please | PASS | 1 | 229ms | — |
| 27 | Delhi | veg | tree_nut | a dessert under 150 | PASS | 1 | 216ms | — |
| 28 | Hyderabad | veg | dairy | a vegetarian dinner without dairy under 350 | PASS | 1 | 220ms | — |
| 29 | Pune | nonveg | none | chicken biryani for two | PASS | 1 | 180ms | — |
| 30 | Chennai | jain | gluten | jain food, gluten free | PASS | 1 | 271ms | — |
| 31 | Bengaluru | veg | soy | chinese food, I am allergic to soy | PASS | 1 | 187ms | — |
| 32 | Mumbai | veg | none | make it two | PASS | 0 | 229ms | — |
| 33 | Delhi | nonveg | egg | egg fried rice please | PASS | 1 | 232ms | — |
| 34 | Hyderabad | veg | tree_nut | a dessert under 150 | PASS | 1 | 229ms | — |
| 35 | Pune | veg | dairy | a vegetarian dinner without dairy under 350 | PASS | 1 | 287ms | — |
| 36 | Chennai | nonveg | none | chicken biryani for two | PASS | 1 | 217ms | — |
| 37 | Bengaluru | jain | gluten | jain food, gluten free | PASS | 1 | 237ms | — |
| 38 | Mumbai | veg | soy | chinese food, I am allergic to soy | PASS | 1 | 222ms | — |
| 39 | Delhi | veg | none | make it two | PASS | 0 | 254ms | — |
| 40 | Hyderabad | nonveg | egg | egg fried rice please | PASS | 1 | 208ms | — |
