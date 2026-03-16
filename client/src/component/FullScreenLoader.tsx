import { Box, CircularProgress } from "@mui/material";

const FullScreenLoader = () => {
	return (
		<Box
			sx={{
				position: "fixed",
				top: "50%",
				left: "50%",
				transform: "translate(-50%, -50%)",
				overflow: "hidden",
			}}
		>
			<CircularProgress size={60} color="primary" />
		</Box>
	);
};

export default FullScreenLoader;
