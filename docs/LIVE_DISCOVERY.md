# Live farmhouse discovery — showcase extension

Separate external Google Maps discovery at /explore-live. Authenticated, on-demand queries for Nashik, Igatpuri and Trimbakeshwar, no MongoDB ingestion, no scraping, no booking/payment on external listings. Search uses Places API (New) with explicit fields and max 12 results. Actual rates and availability are not provided by Google Places as rental quotes; optional price level/range is explicitly labeled as provider information. Contact the property through its official website or Maps. Only FunFarm-managed inventory can be reserved.

Authorized adult project operator must configure Google Cloud Places API (New), restricted server key, quotas and billing controls if applicable. Backend environment: FUNFARM_ENABLE_EXTERNAL_DISCOVERY=true and FUNFARM_GOOGLE_PLACES_KEY. Default false. No key committed; never put this key in NEXT_PUBLIC variables. Search 6/account and 30/global per existing rate window; photo 30/account and 120/global. Field selections including ratings and price may incur higher SKU charges. No free-cost guarantee. Separate optional Maps Embed key restricted to intended browser referrers and Maps Embed API, set NEXT_PUBLIC_FUNFARM_MAPS_EMBED_KEY in frontend before build. Never reuse server key.

Gallery loads selected photo on demand from Google-provided URI, up to 8 photos, full-screen dialog with navigation and 100–300% zoom/pan via scrolling. Author attribution and source photo links when supplied; no copying into owned property gallery, caching or database storage. Google Maps attribution visible; verify compliance with current provider policies before public release. Map, satellite and Street View use Google embed or external Maps. Street View is coverage dependent and may show nearby road, not interior. No fabricated panorama, no AI reconstruction of real properties. Owner-supplied licensed 360-degree interior tours remain a separate feature.

CSS transitions, responsive layout and reduced-motion-aware hover/loading. No Motion/GSAP/Rive dependency added in this task. Tests use mocked provider responses, not real API calls. Actual key, billing eligibility, source attribution rendering, browser maps and photo review remain pending. No external listing data sent into the LLM or n8n; future automation must use owner-authorized data, not Google content harvesting.

References: https://developers.google.com/maps/documentation/places/web-service/text-search
https://developers.google.com/maps/documentation/places/web-service/place-photos
https://developers.google.com/maps/documentation/places/web-service/policies
https://developers.google.com/maps/documentation/embed/embedding-map
