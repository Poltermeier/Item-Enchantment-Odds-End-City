# Java Edition version coverage

Each range groups stable Java Edition releases with identical modeled vanilla End City odds. The separate reference datasets capture changes to the pool weights and available gear.

| Range | Included releases | Main pool weight | Reference data |
|---|---|---:|---|
| 1.11.1–1.13.2 | 1.11.1, 1.11.2, 1.12, 1.12.1, 1.12.2, 1.13, 1.13.1, 1.13.2 | 85 | 1.21.8 |
| 1.14.3–1.21.8 | 1.14.3, 1.14.4, 1.15, 1.15.1, 1.15.2, 1.16, 1.16.1, 1.16.2, 1.16.3, 1.16.4, 1.16.5, 1.17, 1.17.1, 1.18, 1.18.1, 1.18.2, 1.19, 1.19.1, 1.19.2, 1.19.3, 1.19.4, 1.20, 1.20.1, 1.20.2, 1.20.3, 1.20.4, 1.20.5, 1.20.6, 1.21, 1.21.1, 1.21.2, 1.21.3, 1.21.4, 1.21.5, 1.21.6, 1.21.7, 1.21.8 | 85 | 1.21.8 |
| 1.21.9–1.21.10 | 1.21.9, 1.21.10 | 86 | 1.21.9 |
| 1.21.11–26.3 | 1.21.11, 26.1, 26.1.1, 26.1.2, 26.2, 26.3 | 89 | 26.3 |

Both historical ranges have a pool of weight 85 and the original 14 enchanted entries. Across all covered releases, the equipment pool has two to six rolls, enchanted entries have weight three and original levels 20–39, and End Ships have two treasure chest markers. Within each range, item enchantability, candidate ranks, weights, compatibility and the selection rules match over the relevant levels. Before 1.21 the loot function used the treasure flag and the enchantments were defined in code. The old ID `minecraft:sweeping` corresponds to `minecraft:sweeping_edge`. The independent armor trim pool added in 1.20 cannot produce enchanted equipment and contributes zero chance of a match.

The boundaries reflect changes to the odds. Sweeping Edge first appeared in 1.11.1, so older versions have a different sword distribution. Releases 1.14 through 1.14.2 used different selection weights and allowed the different protection enchantments together. Their exclusivity was restored in 1.14.3. In 1.21.9 copper horse armor increased the pool weight to 86. Copper horse armor has weight one and no enchantment roll. In 1.21.11 enchanted diamond spears added another entry, taking the pool to 89. In 26.3 the loot JSON uses a typed entry modifier. Resolving it yields the same equipment odds as in 1.21.11, and the selection rules still match.

Version support concerns analytical odds for vanilla loot. Seeded outcomes may vary across releases, and snapshots and custom loot tables are outside the coverage.

The audit compared the loot pool and ship markers by release. For the releases through 1.20.4, it ran the vanilla candidate routine on all 14 items across their reachable modified levels and compared ranks, weights, compatibility and item enchantability. For 1.20.5 and 1.20.6 it checked the built-in enchantments and their eligibility tags. For the 1.21 releases it resolved the data-driven definitions and tags, checked item enchantability and compared the selection implementation.

Sources for the audit include the [official Mojang version manifest and server archives](https://piston-meta.mojang.com/mc/game/version_manifest_v2.json), the [MCP configuration archive](https://maven.minecraftforge.net/de/oceanlabs/mcp/mcp_config/) for releases without official mappings, and the [Minecraft Wiki Java Edition release history](https://minecraft.wiki/w/Java_Edition_version_history). The current reference-data import is described separately in [Data sources](DATA_SOURCES.md).
