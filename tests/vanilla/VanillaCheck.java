// Adapter for the official Java 1.21.8 server archive. See docs/VALIDATION.md.
import java.util.List;

class VanillaCheck {
    public static void main(String[] args) throws Exception {
        ac.a();
        amg.a();
        awz packs = axc.c();
        packs.a();
        packs.b(List.of("vanilla"));
        try (axh resources = new axh(awd.b, packs.h())) {
            jz.b builtin = jz.a(mm.aJ);
            var pending = baf.a(resources, builtin);
            var lookups = baf.a(builtin, pending);
            pending.forEach(tags -> tags.d());
            jz.b registries = alz.a(resources, lookups, alz.a);
            var options = registries.f(mn.aW).b(azr.n);
            sample(new dcv(dcz.ql), options, "unbreaking", 3, 500000, 12108);
            sample(new dcv(dcz.qS), options, "protection", 4, 500000, 9188);
        }
    }

    private static void sample(dcv item, jp<dji> options, String id, int rank, int trials, long seed) {
        bck random = new elb(seed);
        int exact = 0;
        int atLeast = 0;
        for (int i = 0; i < trials; i++) {
            List<djl> result = djk.b(random, item, 20 + random.a(20), options.a());
            boolean hit = result.stream().anyMatch(e -> e.b().g().equals("minecraft:" + id) && e.c() == rank);
            if (hit) {
                atLeast++;
                if (result.size() == 1) exact++;
            }
        }
        amg.a("VANILLA " + id + " " + rank + ": " + exact + " exact, " + atLeast + " at least, " + trials + " trials");
    }
}
