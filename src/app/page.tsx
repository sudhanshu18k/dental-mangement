import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';

export default async function Home() {
  try {
    const { userId } = await auth();
    if (userId) {
      redirect('/dashboard');
    } else {
      redirect('/sign-in');
    }
  } catch {
    redirect('/sign-in');
  }
}
