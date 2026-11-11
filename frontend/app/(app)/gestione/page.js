import { redirect } from 'next/navigation';

// vecchio indirizzo: ora la sezione si chiama "Altro"
export default function Page() {
  redirect('/altro');
}
