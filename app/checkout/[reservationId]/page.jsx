'use client';
import {use} from 'react';
import Link from 'next/link';
import Navbar from '@/components/navbar';
import Footer from '@/components/footer';
import {useAuth} from '@/lib/authContext';
import TestCheckout from '@/components/test-checkout';
export default function Page({params}){
 const {reservationId}=use(params),{user,loading}=useAuth();
 return <><Navbar/><main className="ff-shell pt-28 pb-16"><section className="mx-auto max-w-6xl">{loading?<p role="status">Checking your session…</p>:!user?<Link className="underline" href="/auth/login">Sign in to access checkout</Link>:<TestCheckout key={user.id+':'+reservationId} reservationId={reservationId}/>}</section></main><Footer/></>;
}
