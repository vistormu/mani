import { serveForever } from "./serve";
import { Store } from "./store";

if (import.meta.main) await serveForever(new Store(process.env.MANI_DB ?? "mani.sqlite"));
