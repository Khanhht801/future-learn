import type { ComponentProps } from 'react';
import { websiteImage } from '../website-images';

export function WebsiteImage(props: ComponentProps<'img'>) {
  return <img {...props} src={websiteImage(props.src)} />;
}

export function WebsiteSvgImage(props: ComponentProps<'image'>) {
  return <image {...props} href={websiteImage(props.href)} />;
}
