# Validation

The data validation checks the target version, ship chest count, both pool weights and roll providers, all 14 enchanted entries, the 20–39 inclusive range, tag closure, valid cost definitions, and the availability of candidates for every item.

The Node suites verify normalized modified-level distributions, float rounding in the sampler, inclusive cost checks, rank selection, incompatibilities, selection order and stopping rules, multiple loot pools, small-probability stability, state limits, and mode/order invariants. A separate complete path enumerator validates against hand-calculated examples and the optimized state recurrence. The Chromium suite tests item selection, compatibility filtering, recalculation in both modes, malformed links, the mobile layout, worker errors and cancellation, and sharing a rare nonzero result. The test server mounts the deployable files under the GitHub Pages repository path.

## Independent JavaScript simulation

The seeded sampler performs explicit weighted loot rolls, operates on a 24-bit random float grid using `Math.fround`, and filters the candidate list after each pick. Its selection logic is independent of the analytical recurrence. The intervals are two-sided 95% Wilson score intervals.

| Case and sample | Metric | Analytical | Simulated | 95% Wilson interval |
|---|---|---:|---:|---:|
| Diamond Sword, Unbreaking III, At Least, 1,500,000 ships, seed 12108 | Given item | 31.6740% | 31.7977% | 31.5999–31.9962% |
| Same | Chest | 4.3851% | 4.4124% | 4.3797–4.4454% |
| Same | Ship | 8.5779% | 8.5876% | 8.5429–8.6325% |
| Diamond Boots, Protection IV + Unbreaking III, Exact Match, 250,000 ships, seed 9188 | Given item | 5.2074% | 5.2556% | 5.0268–5.4943% |
| Same | Chest | 0.7328% | 0.7332% | 0.7005–0.7674% |
| Same | Ship | 1.4602% | 1.4596% | 1.4133–1.5074% |

One preliminary 120,000-ship sword run placed the analytical chest result 0.004 percentage points below its 95% interval. The larger run placed all three analytical results inside their intervals. Neither simulation can resolve arbitrary rare-event probabilities. For example, the model and a separate 180,000-ship run both yielded zero hits for Diamond Boots with exactly Protection IV and Feather Falling IV. Their candidate rank bands do not overlap.

## Vanilla enchantment helper

The standalone Java adapter invokes Minecraft's own `EnchantmentHelper.selectEnchantment` with vanilla item stacks, vanilla tags and an Xoroshiro random source. It samples 500,000 enchantment selections per item with uniform original levels 20–39. This cross-check covers the conditional stage. The independent JavaScript sampler separately checks the chest and ship aggregation.

| Case | Mode | Vanilla hits | Vanilla rate | Analytical |
|---|---|---:|---:|---:|
| Diamond Sword, Unbreaking III | Exact Match | 21,449 | 4.2898% | 4.2669% |
| Diamond Sword, Unbreaking III | At Least | 158,053 | 31.6106% | 31.6740% |
| Diamond Boots, Protection IV | Exact Match | 16,941 | 3.3882% | 3.4311% |
| Diamond Boots, Protection IV | At Least | 119,057 | 23.8114% | 23.8416% |

All four analytical values fall within the corresponding 95% Wilson intervals. To reproduce using Java 21+, download the official server archive from the URL in `data/versions/1.21.8/metadata.json` and save it as `server-bundle.jar` in a scratch directory.

```sh
unzip -jo server-bundle.jar 'META-INF/versions/*/*.jar'
unzip -o server-bundle.jar 'META-INF/libraries/*'
libs=$(find META-INF/libraries -name '*.jar' | paste -sd: -)
java -Xmx1g --class-path "server-1.21.8.jar:$libs" /path/to/repository/tests/vanilla/VanillaCheck.java
```

The adapter uses the obfuscated 1.21.8 names identified by the official mappings. It runs locally on the library classpath and requires no world or running server.
