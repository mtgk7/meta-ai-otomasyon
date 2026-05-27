import { redirect } from 'next/navigation';

/**
 * Kök sayfa — Dashboard'a yönlendirir.
 */
export default function HomePage() {
  redirect('/dashboard');
}
