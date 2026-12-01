# End City loot probability model

## Loot draws

For a pool with positive entry weights $w_i$, the chance of picking entry $i$ is $w_i / W$, where $W = \sum_i w_i$. A missing weight defaults to one. The 1.21.8 End City treasure table has a pool of total weight 85 with two to six rolls, each roll count equally likely. The 14 eligible enchanted equipment entries weigh three each. In 1.21.9 copper horse armor adds one weight point and has no enchantment roll. In 1.21.11 the enchanted diamond spear adds three more, bringing the pool to 89. The independent single-roll trim pool has total weight 15 and contains no relevant equipment. The compiler models the verified flat item and empty entries with constant or inclusive integer uniform providers. It rejects unsupported conditions, qualities, bonus rolls, and nested entries.

For entries that produce the same enchanted base item in one pool, sum their normalized weights for the base-item chance $b$. Weight each entry's matching chance $e_i$ by that entry's normalized weight and sum to get the joint per-roll chance $p$. The conditional chance is $p/b$.

## Modified enchantment levels

Each eligible entry uses an inclusive uniform integer $L\in[20,39]$ and the option tag `minecraft:on_random_loot`. For enchantability $a$, set $w=\lfloor a/4\rfloor+1$. Minecraft draws two integers uniform on $0,\ldots,w-1$. Their sum $S=s$ has mass $(w-|w-1-s|)/w^2$ for $0\leq s\leq2(w-1)$. Define $B=L+1+S$.

The official helper perturbs $B$ by adding $B((U+V-1)0.15)$ using Java float operations, rounds to the nearest integer with half ties toward positive infinity, then clamps at one. Here $U,V$ are continuous independent uniforms on $[0,1)$. The CDF of $U+V$ is zero below zero, $x^2/2$ on $[0,1]$, $1-(2-x)^2/2$ on $[1,2]$, and one above two. Substitute $x=1+(y/B-1)/0.15$ for the CDF of the pre-rounding level at $y$. A resulting integer $m\geq2$ receives the mass from $m-0.5$ to $m+0.5$. Level one includes all values below 1.5. Mix these masses over $S$.

### Float approximation

The probability sum is analytical within the model. The vanilla PRNG, its seed correlations, discrete floats, and float operations are distinct from the continuous model. To bound the discrepancy due to the float approximation alone, couple each uniform to `floor(U * 2^24) / 2^24`. Over the supported range the two inputs move by less than $2^{-23}$ in sum. Round-to-nearest binary32 addition in $[0,2]$ contributes at most $2^{-24}$, subtraction near $[-1,1]$ at most $2^{-25}$, and multiplication by the rounded factor 0.15 adds less than $2^{-25}$ in absolute modifier units including the constant representation. Rounding the level product and final sum contributes below $2^{-23}B$ combined. The implementation uses the conservative envelope $B 2^{-21}$. The rounded results can differ only if the continuous value is within this envelope of a half-integer boundary at or above 1.5. Sum the CDF mass of those intervals, then average the resulting bounds over $S$ and $L$. This is an absolute upper bound on the conditional probability difference under the independent-random-input model. It gives no relative-error guarantee for rare events and does not model PRNG correlation.

## Candidates and selection

For a fixed modified level $m$, take the option tag from the loot function. Each enchantment must accept the item as a primary item. In Java 1.21.8 the primary check requires supported items and additionally checks the primary holder set when provided. An item can support an enchantment via other mechanics without appearing in this loot pool. The first valid rank encountered from maximum down to one becomes the candidate. A rank $r$ is valid when $m$ lies between the inclusive minimum and maximum cost functions, each expressed as base plus its per-level increment times $r-1$. The resolved tag determines how treasure enchantments and curses participate.

When candidates exist, the first enchantment is mandatory. Each pick from the current set $C$ has mass $w_e/\sum_{c\in C}w_c$. After that first pick, the game tests `nextInt(50) <= m`, so continuation has probability $q(m)=\min(1,(m+1)/50)$. If that succeeds it removes the last choice and both directions of incompatibility from the existing list. The persistent filtered list preserves exclusions from earlier picks. If the list is empty, the selection ends regardless of the continuation test. Otherwise it picks from the filtered list with renormalized weights and halves the current level with floor division. Only the continuation probability uses the halved level. The candidates and ranks were built once, at the initial modified level.

## Path sum and memoization

A state is the remaining mask, missing target mask, current level and first-draw flag. The masks plus the current level and phase determine all possible future branches. If any missing target bit is absent from the remaining mask, that state's success mass is zero. In Exact Match, a path that selects any other enchantment contributes zero. The denominator still includes such choices. At Least permits them, applies their exclusions, and returns success once the required levels are all found.

For Exact Match, a complete target leads to success if the selection stops. With remaining candidates and after the first pick, that branch has mass $1-q(m)$. If no candidates remain, a complete target succeeds with mass one. An incomplete target fails on either type of stop. The recurrence sums this stop term and the child probabilities times their weighted selection and continuation probabilities. Two successful orders can have different weights because they leave different candidate sets at intermediate steps. Memoization reuses the same suffix result when orders reach equivalent states. The analysis counts successful terminal orders for Exact Match and prefixes ending at the last requirement for At Least, by modified level.

For each original level $l$, the conditional match probability is the weighted sum of path masses over the distribution of $m$ given $l$. The corresponding contribution is that probability divided by 20. Summing the contributions gives $P(E\mid I)$ for an eligible loot entry.

## Chests and ships

For independent draws, a pool with success probability $p$ per draw and $n$ draws hits at least once with probability $1-(1-p)^n$. Average this expression over every roll count, then combine independent pool misses by multiplication. An End Ship has two relevant chests, giving ship hit probability $1-(1-P(\text{chest}))^2$.

The application assumes fresh, independently distributed draws and chests. It does not compute loot from a specific world seed or model correlations across particular chest seeds. It uses double precision for the analytical calculation and `log1p` and `expm1` for the complement calculations. A positive hit probability $p$ implies a geometric mean of $1/p$ attempts through the first hit. A zero probability has no finite expected wait.
