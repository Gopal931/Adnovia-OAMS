import { Box, Stack, Typography } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";

interface UploadSummaryBarProps {
	totalSaved: number;
	totalFailed: number;
	activeLeadType: "saved" | "failed" | null;
	setActiveLeadType: React.Dispatch<
		React.SetStateAction<"saved" | "failed" | null>
	>;
}

const UploadSummaryBar = ({
	totalSaved,
	totalFailed,
	activeLeadType,
	setActiveLeadType,
}: UploadSummaryBarProps) => {
	return (
		<Stack spacing={1}>
			<Box
				onClick={() =>
					setActiveLeadType(prev =>
						prev === "saved" ? null : "saved"
					)
				}
				sx={{
					px: 2,
					py: 2,
					borderRadius: 1,
					border: "1px solid",
					borderColor:
						activeLeadType === "saved"
							? "success.main"
							: "success.light",
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					cursor: "pointer",
					transition: "all 0.15s",
					"&:hover": {
						borderColor: "success.main",
						bgcolor: "success.light",
					},
				}}
			>
				<Typography sx={{ fontSize: 12, fontWeight: 500 }}>
					Uploaded Leads
				</Typography>
				<Stack direction="row" alignItems="center" spacing={1}>
					<Typography
						sx={{
							fontSize: 13,
							fontWeight: 700,
							color: "success.dark",
						}}
					>
						{totalSaved} lead{totalSaved !== 1 ? "s" : ""}
					</Typography>
					<ExpandMoreIcon
						sx={{
							fontSize: 14,
							color: "success.main",
							transform:
								activeLeadType === "saved"
									? "rotate(180deg)"
									: "none",
							transition: "transform 0.2s",
						}}
					/>
				</Stack>
			</Box>

			{totalFailed > 0 && (
				<Box
					onClick={() =>
						setActiveLeadType(prev =>
							prev === "failed" ? null : "failed"
						)
					}
					sx={{
						px: 2,
						py: 2,
						borderRadius: 1,
						border: "1px solid",
						borderColor:
							activeLeadType === "failed"
								? "error.main"
								: "error.light",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						cursor: "pointer",
						transition: "all 0.15s",
						"&:hover": {
							borderColor: "error.main",
							bgcolor: "error.50",
						},
					}}
				>
					<Typography sx={{ fontSize: 12, fontWeight: 500 }}>
						Failed to Upload
					</Typography>
					<Stack direction="row" alignItems="center" spacing={1}>
						<Typography
							sx={{
								fontSize: 13,
								fontWeight: 700,
								color: "error.dark",
							}}
						>
							{totalFailed} lead{totalFailed !== 1 ? "s" : ""}
						</Typography>
						<ExpandMoreIcon
							sx={{
								fontSize: 14,
								color: "error.main",
								transform:
									activeLeadType === "failed"
										? "rotate(180deg)"
										: "none",
								transition: "transform 0.2s",
							}}
						/>
					</Stack>
				</Box>
			)}

			{totalFailed > 0 && (
				<Box
					sx={{
						px: 2,
						py: 2,
						borderRadius: 1,
						border: "1px solid",
						borderColor: "divider",
						bgcolor: "background.default",
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
					}}
				>
					<Typography
						sx={{
							fontSize: 12,
							color: "text.secondary",
							fontWeight: 500,
						}}
					>
						Total Processed
					</Typography>
					<Typography
						sx={{
							fontSize: 13,
							fontWeight: 700,
							color: "text.primary",
						}}
					>
						{totalSaved + totalFailed} leads
					</Typography>
				</Box>
			)}
		</Stack>
	);
};

export default UploadSummaryBar;
