/** Island components available to the server renderer. Keep in sync with src/client/entry.tsx. */
import MobileNav from './MobileNav';
import WalletLive from './WalletLive';
import MemberQr from './MemberQr';
import CopyField from './CopyField';
import StaffTerminal from './StaffTerminal';
import SidebarToggle from './SidebarToggle';
import RewardPreview from './RewardPreview';
import PrintButton from './PrintButton';
import ShowWhen from './ShowWhen';
import CafeScanner from './CafeScanner';
import FillInput from './FillInput';
import ImagePicker from './ImagePicker';
import BrandPreview from './BrandPreview';
import PasswordInput from './PasswordInput';
import ReplyBox from './ReplyBox';
import InstallPrompt from './InstallPrompt';
import ColourFromLogo from './ColourFromLogo';
import BackButton from './BackButton';
import CounterDemo from './CounterDemo';
import RewardCost from './RewardCost';

export const islandComponents: Record<string, (props: any) => any> = {
  MobileNav,
  WalletLive,
  MemberQr,
  CopyField,
  StaffTerminal,
  SidebarToggle,
  RewardPreview,
  PrintButton,
  ShowWhen,
  CafeScanner,
  FillInput,
  ImagePicker,
  BrandPreview,
  PasswordInput,
  ReplyBox,
  InstallPrompt,
  ColourFromLogo,
  BackButton,
  CounterDemo,
  RewardCost,
};
