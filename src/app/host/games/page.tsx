import { redirect } from 'next/navigation';
export default function HostGamesRedirect() {
  redirect('/host/dashboard');
}
