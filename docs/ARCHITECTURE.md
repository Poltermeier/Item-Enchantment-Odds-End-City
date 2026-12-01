# Architecture

The static HTML/CSS and module entry point build the form and results. `src/data.js` maps supported releases to a version range and loads the corresponding local reference JSON. Share links store the range ID and can still be opened with a supported single-release ID. The interface uses the engine's eligibility queries to populate items, enchantments and levels. User-editable configuration is encoded as `v`, `table`, `item`, `mode` and repeated `e=id:level` URL parameters. Restoring a link validates each setting against the data and reports invalid values.

The worker loads and caches calculator instances by version. The engine is independent of the DOM and uses separate modules for loot pools, level distributions, weighted selection, and aggregation. A calculator reuses modified level distributions and candidate lists. Each select recurrence caches bitmask states for its initial level, with a shared 250,000-state budget per query. Cancelling terminates the worker, which is recreated on the next query. A failed or cancelled calculation never substitutes simulated odds.

Presentation strings are owned by the UI and HTML, with centralized mode and number format helpers. A second language can supply translated text and formatted item/enchantment names without changing the saved IDs, imported data, or model.

A versioned importer obtains the pinned vanilla data, resolves tags and derives the narrow model inputs. The build copies only static runtime assets into `dist/`. Independent simulation, validation tools and tests are kept in the source repository.
