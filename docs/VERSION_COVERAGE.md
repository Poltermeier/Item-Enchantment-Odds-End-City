# Java Edition version coverage

The calculator groups stable Java Edition releases with identical vanilla End City odds for its 14 enchanted equipment items. The two ranges share the 1.21.8 reference dataset.

| Range | Included releases |
|---|---|
| 1.11.1–1.13.2 | 1.11.1, 1.11.2, 1.12, 1.12.1, 1.12.2, 1.13, 1.13.1, 1.13.2 |
| 1.14.3–1.21.8 | 1.14.3, 1.14.4, 1.15, 1.15.1, 1.15.2, 1.16, 1.16.1, 1.16.2, 1.16.3, 1.16.4, 1.16.5, 1.17, 1.17.1, 1.18, 1.18.1, 1.18.2, 1.19, 1.19.1, 1.19.2, 1.19.3, 1.19.4, 1.20, 1.20.1, 1.20.2, 1.20.3, 1.20.4, 1.20.5, 1.20.6, 1.21, 1.21.1, 1.21.2, 1.21.3, 1.21.4, 1.21.5, 1.21.6, 1.21.7, 1.21.8 |

The shared inputs are a pool of weight 85 with two to six rolls, the same enchanted entries at weight three with original levels 20–39, and two treasure chest markers in the End Ship template. Item enchantability, candidate ranks, weights, compatibility and the selection rules also match over the relevant levels. Before 1.21 the loot function used the treasure flag and the enchantments were defined in code. The old ID `minecraft:sweeping` corresponds to `minecraft:sweeping_edge`. The independent armor trim pool added in 1.20 cannot produce enchanted equipment and contributes zero chance of a match.

The boundaries reflect changes to the odds. Sweeping Edge first appeared in 1.11.1, so older versions have a different sword distribution. Releases 1.14 through 1.14.2 used different selection weights and allowed the different protection enchantments together. Their exclusivity was restored in 1.14.3. In 1.21.9 copper horse armor increased the pool weight to 86. In 1.21.11 enchanted diamond spears added another entry. Versions with their own loot distribution would need a separate model profile.

Version support concerns analytical odds for vanilla loot. Seeded outcomes may vary across releases, and snapshots and custom loot tables are outside the coverage.

The audit compared the loot pool and ship markers by release. For the releases through 1.20.4, it ran the vanilla candidate routine on all 14 items across their reachable modified levels and compared ranks, weights, compatibility and item enchantability. For 1.20.5 and 1.20.6 it checked the built-in enchantments and their eligibility tags. For the 1.21 releases it resolved the data-driven definitions and tags, checked item enchantability and compared the selection implementation.

Sources for the audit include the [official Mojang version manifest and server archives](https://piston-meta.mojang.com/mc/game/version_manifest_v2.json), the [MCP configuration archive](https://maven.minecraftforge.net/de/oceanlabs/mcp/mcp_config/) for releases without official mappings, and the [Minecraft Wiki Java Edition release history](https://minecraft.wiki/w/Java_Edition_version_history). The current reference-data import is described separately in [Data sources](DATA_SOURCES.md).
