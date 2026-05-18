import jwt from "jsonwebtoken";

export const decodeJWTToken = (token, sec) => {
	try {
		const data = jwt.verify(token, sec);
		//  console.log(data);
		data.verified = true;
		return data;
	} catch (error) {
		console.error("Error decoding JWT token:", error);
		throw error;
	}
};
