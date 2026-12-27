# Measurement provider setup and acceptance

Basic Consent Mode only. Production origin: https://seo-playbook.k41x0.is-a.si. GTM-WGLH96J6 / G-WQZDC3Y7QN. Do not load Google before explicit analytics acceptance. No advertising consent. No raw search queries, user IDs or fingerprinting.

## GTM
One Google tag, send_page_view=false, cookie_domain=seo-playbook.k41x0.is-a.si, allow_google_signals=false, allow_ad_personalization_signals=false. Require analytics_storage granted for all analytics tags. Disable overlapping automatic events. One GA4 event tag with exact custom-event allowlist: page_view, knowledge_navigation, knowledge_search, knowledge_search_select, reference_click, chapter_engaged, toc_select, rss_click. Map data layer fields page_type, domain_id, arc_id, chapter_id, resource_id, navigation_type, destination_path, result_count, reference_domain, search_surface, page_location, page_referrer. Do not forward null fields. No advertising tags. Preview before publishing.

## GA4
Keep existing stream; update URL to production origin. Disable enhanced measurement initially to avoid overlap and query capture. Disable Google Signals and advertising personalization. Register event-scoped dimensions only as needed (page_type, arc_id, chapter_id, navigation_type, search_surface, reference_domain); result_count as custom metric if needed. Link new Search Console property. Do not classify ordinary navigation as key events.

## Acceptance (not yet executed)
Fresh visit and reject: no Google requests or GA cookies. Accept: one page_view per document, sanitized page location/referrer, expected custom events only. Revoke: no further custom dispatch, cookie cleanup and reload; inspect network and parent-domain cookies. Test storage failure, repeated accept, keyboard access, mobile layout, overlay search, chapter visibility threshold, candidate isolation. Compare Tag Assistant and DebugView, inspect actual network payloads, check attribution and report availability. Record container version, stream settings and evidence before acceptance. No CI or deployment implied by this document.
