import { Box, Avatar, Typography } from "@mui/material";
import LocalPhoneOutlinedIcon from "@mui/icons-material/LocalPhoneOutlined";
import { fallbackImage } from "../../utils/index";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";

interface LeadCardProps {
	name: string;
	email?: string | null;
	studentMobile?: string | null;
	parentMobile?: string | null;
	whatsappNumber?: string | null;
	stage?: number | null;
	failedReason?: string;
	isFailed?: boolean;
	size?: "small" | "medium";
}

const LeadCard = ({
	name,
	email,
	studentMobile,
	parentMobile,
	whatsappNumber,
	failedReason,
	isFailed,
	size = "medium",
}: LeadCardProps) => {
	const nameParts = (name ?? "").trim().split(" ");
	const firstName = nameParts[0] ?? "";
	const lastName = nameParts[1] ?? "";

	const avatarSize = size === "small" ? 30 : 36;
	const nameFontSize = size === "small" ? 12 : 13;
	const avatarFontSize = size === "small" ? 11 : 13;

	return (
		<Box
			sx={{
				display: "flex",
				alignItems: "flex-start",
				gap: size === "small" ? 1.25 : 1.5,
				border: "1px solid",
				borderColor: isFailed ? "error.light" : "divider",
				borderRadius: 1,
				px: size === "small" ? 1.25 : 1.5,
				py: size === "small" ? 1 : 1.25,
				bgcolor: "background.paper",
			}}
		>
			<Avatar
				src={fallbackImage({
					firstName,
					lastName: lastName || firstName,
				})}
				sx={{
					width: avatarSize,
					height: avatarSize,
					flexShrink: 0,
					fontSize: avatarFontSize,
				}}
			/>
			<Box sx={{ minWidth: 0, flex: 1 }}>
				<Typography
					sx={{
						fontSize: nameFontSize,
						fontWeight: 700,
						color: "text.primary",
						overflow: "hidden",
						textOverflow: "ellipsis",
						whiteSpace: "nowrap",
						textTransform: "capitalize",
						lineHeight: 1.3,
						mb: 0.25,
					}}
				>
					{name}
				</Typography>

				{email && (
					<Typography
						variant="caption"
						component="div"
						sx={{ color: "text.secondary", lineHeight: 1.6 }}
					>
						<EmailOutlinedIcon
							sx={{
								fontSize: size === "small" ? 11 : 13,
								verticalAlign: "text-bottom",
								mr: 0.5,
								color: "text.secondary",
							}}
						/>
						{email}
					</Typography>
				)}

				{[studentMobile, parentMobile, whatsappNumber]
					.filter(Boolean)
					.map((num, idx) => (
						<Typography
							key={idx}
							variant="caption"
							component="div"
							sx={{ color: "text.secondary", lineHeight: 1.5 }}
							noWrap
						>
							<LocalPhoneOutlinedIcon
								sx={{
									fontSize: size === "small" ? 11 : 13,
									verticalAlign: "text-bottom",
									mr: 0.5,
								}}
							/>
							{num}
						</Typography>
					))}

				{failedReason && (
					<Typography
						variant="caption"
						sx={{
							color: "error.main",
							lineHeight: 1.4,
							display: "block",
						}}
					>
						Failed: {failedReason}
					</Typography>
				)}
			</Box>
		</Box>
	);
};

export default LeadCard;
