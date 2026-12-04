import { createApp } from "./app";
import { Store } from "./store";

export default createApp(new Store(process.env.MANI_DB ?? "mani.sqlite"));
