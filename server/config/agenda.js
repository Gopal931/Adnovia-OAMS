import mongoose from "mongoose";
import { Agenda } from "agenda";
import { MongoBackend } from "@agendajs/mongo-backend";

let agendaInstance;

export const initAgenda = async () => {
	if (agendaInstance) {
		return agendaInstance;
	}

	const mongoDb = mongoose.connection.db;
	if (!mongoDb) {
		throw new Error("MongoDB must be connected before initializing Agenda");
	}

	agendaInstance = new Agenda({
		name: "oams-server",
		processEvery: "2 seconds",
		defaultConcurrency: 5,
		maxConcurrency: 20,
		defaultLockLifetime: 10 * 60 * 1000,
		removeOnComplete: true,
		backend: new MongoBackend({
			mongo: mongoDb,
			collection: "agendaJobs",
			ensureIndex: true,
		}),
	});

	await agendaInstance.ready;
	return agendaInstance;
};

export const getAgenda = () => {
	if (!agendaInstance) {
		throw new Error("Agenda has not been initialized");
	}

	return agendaInstance;
};
