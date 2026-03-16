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
}

const StatCard = ({
	title,
	value,
	icon: Icon,
	trend,
	trendUp,
	borderColor,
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
								sx={{ mt: 0.5 }}
							>
								{trend}
							</Typography>
						)}
					</Box>
					<Box
						sx={{
							width: 40,
							height: 40,
							borderRadius: 1,
							bgcolor: "primary.main",
							opacity: 0.1,
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							position: "relative",
						}}
					>
						<Box
							sx={{
								position: "absolute",
								inset: 0,
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
								opacity: 10,
							}}
						>
							<Icon
								style={{
									width: 20,
									height: 20,
									color: "hsl(217, 91%, 60%)",
								}}
							/>
						</Box>
					</Box>
				</Box>
			</CardContent>
		</Card>
	);
};

export default StatCard;
