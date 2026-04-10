import { Card, CardContent, Box, Typography } from "@mui/material";
import { type SvgIconComponent } from "@mui/icons-material";
import { type LucideIcon } from "lucide-react";

interface StatCardProps {
	title: string;
	value: string | number;
	icon: LucideIcon | SvgIconComponent;
	trend?: string;
	trendUp?: boolean;
	borderColor?: string;
	iconBg?: string;
	iconColor?: string;
}

const StatCard = ({
	title,
	value,
	icon: Icon,
	trend,
	trendUp,
	borderColor,
	iconBg = "rgba(25, 118, 210, 0.1)",
	iconColor = "#1976d2",
}: StatCardProps) => {
	return (
		<Card
			sx={{
				borderLeft: borderColor
					? `4px solid ${borderColor}`
					: undefined,
			}}
		>
			<CardContent sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}>
				<Box
					sx={{
						display: "flex",
						alignItems: "flex-start",
						justifyContent: "space-between",
					}}
				>
					<Box>
						<Typography
							variant="body2"
							color="text.secondary"
							fontWeight={500}
						>
							{title}
						</Typography>
						<Typography
							variant="h5"
							fontWeight={700}
							sx={{ mt: 0.5 }}
						>
							{value}
						</Typography>
						{trend && (
							<Typography
								variant="caption"
								fontWeight={500}
								color={trendUp ? "success.main" : "error.main"}
								sx={{ mt: 0.5, display: "block" }}
							>
								{trend}
							</Typography>
						)}
					</Box>
					<Box
						sx={{
							width: 42,
							height: 42,
							borderRadius: 1.5,
							bgcolor: iconBg,
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							flexShrink: 0,
						}}
					>
						<Icon
							style={{
								width: 22,
								height: 22,
								color: iconColor,
							}}
						/>
					</Box>
				</Box>
			</CardContent>
		</Card>
	);
};

export default StatCard;
