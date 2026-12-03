import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Hero } from '@/components/sections/Hero';
import { Chat } from '@/components/sections/Chat';

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Chat />
      </main>
      <Footer />
    </>
  );
}
