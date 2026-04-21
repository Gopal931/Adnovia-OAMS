import { Box, Stack, Typography } from "@mui/material";
import type { SvgIconProps } from "@mui/material/SvgIcon";
import type { ElementType } from "react";

interface NoRowsOverlayProps {
	icon: ElementType<SvgIconProps>;
	primaryMessage: string;
	secondaryMessage: string;
}

export function NoRowsOverlay({
	icon: Icon,
	primaryMessage,
	secondaryMessage,
}: NoRowsOverlayProps) {
	return (
		<Stack
			height="100%"
			alignItems="center"
			justifyContent="center"
			spacing={1.5}
		>
			<Box
				sx={{
					width: 56,
					height: 56,
					borderRadius: "50%",
					bgcolor: "action.hover",
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
				}}
			>
				<Icon
					sx={{
						fontSize: 28,
						color: "text.disabled",
					}}
				/>
			</Box>
			<Typography variant="body2" fontWeight={600} color="text.secondary">
				{primaryMessage}
			</Typography>
			<Typography variant="caption" color="text.disabled">
				{secondaryMessage}
			</Typography>
		</Stack>
	);
}
