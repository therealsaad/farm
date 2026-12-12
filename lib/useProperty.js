'use client';
import {useEffect,useState} from 'react';
import {request} from './api';
export function useProperty(slug){
 const [state,setState]=useState({property:null,error:null,loading:true});
 useEffect(()=>{let active=true;setState({property:null,error:null,loading:true});request('/properties/'+encodeURIComponent(slug)).then(r=>{if(active)setState({property:r.property,error:null,loading:false})}).catch(e=>{if(active)setState({property:null,error:e.message,loading:false})});return()=>{active=false}},[slug]);
 return state;
}
