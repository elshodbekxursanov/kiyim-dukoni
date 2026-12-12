import React from 'react';
import { Categories, Collections, FeaturedProducts, Features, Hero, InstagramFeed, Newsletter, Stats, Testimonials } from '../components/home';

export const HomePage: React.FC = () => (
  <>
    <Hero />
    <Features />
    <Categories />
    <FeaturedProducts />
    <Collections />
    <Stats />
    <Testimonials />
    <InstagramFeed />
    <Newsletter />
  </>
);

