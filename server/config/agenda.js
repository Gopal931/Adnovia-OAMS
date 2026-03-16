import { Agenda } from "agenda";
import { APP_CONFIG } from "./env.js";

const agenda = new Agenda({
	db: { address: APP_CONFIG.MONGO_URI, collection: "agendaJobs" },
});

export default agenda;
