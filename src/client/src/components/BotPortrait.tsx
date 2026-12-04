import { Avatar, type AvatarProps } from '@mui/material';

export function BotPortrait({ botId, children, ...props }: AvatarProps & { botId: string }) {
  return (
    <Avatar
      {...props}
      src={`/api/bots/${encodeURIComponent(botId)}/avatar`}
      slotProps={{ ...props.slotProps, img: { alt: '', decoding: 'async' } }}
    >
      {children}
    </Avatar>
  );
}
