import { Box, Stack, Typography } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";

const FieldDiffRow = ({
	label,
	from,
	to,
}: {
	label: string;
	from: string | null;
	to: string | null;
}) => (
	<Box sx={{ py: 1, borderBottom: "1px solid", borderColor: "divider" }}>
		<Typography
			variant="caption"
			sx={{
				color: "text.secondary",
				fontWeight: 600,
				display: "block",
				mb: 0.5,
			}}
		>
			{label}
		</Typography>
		<Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap">
			<Typography
				variant="caption"
				sx={{
					color: from ? "error.main" : "text.disabled",
					textDecoration: from ? "line-through" : "none",
					px: 1,
					py: 0.25,
					borderRadius: 0.75,
					fontSize: 12,
				}}
			>
				{from || "N/A"}
			</Typography>
			<ArrowForwardIcon sx={{ fontSize: 12, color: "text.disabled" }} />
			<Typography
				variant="caption"
				sx={{
					color: to ? "success.dark" : "text.disabled",
					fontWeight: to ? 600 : 400,
					px: 1,
					py: 0.25,
					borderRadius: 0.75,
					fontSize: 12,
				}}
			>
				{to || "N/A"}
			</Typography>
		</Stack>
	</Box>
);

export default FieldDiffRow;
