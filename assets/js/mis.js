( function () {
	'use strict';

	// Selectors for the classic Divi Blog module
	const BLOG_WRAPPER_SEL   = '.et_pb_ajax_pagination_container';
	const BLOG_ITEMS_SEL     = '.et_pb_blog_posts .et_pb_post';
	const BLOG_CONTAINER_SEL = '.et_pb_blog_posts';

	// Selector for Divi 5 custom Loop layouts
	const LOOP_ITEM_ATTR = '[data-loop-item]';

	// Next-page link — same for both modes
	const NEXT_LINK_SEL = '.wp-pagenavi .nextpostslink, .pagination .next, a[rel="next"]';

	// ─── Debug ───────────────────────────────────────────────────────────────────

	const DEBUG = typeof misSettings !== 'undefined' && misSettings.debug;

	function dbg( ...args ) {
		if ( DEBUG ) console.log( '[MIS]', ...args );
	}

	function snapshotDOM() {
		dbg( '── DOM Snapshot ──────────────────────────────' );
		dbg( '.mis-trigger elements:', document.querySelectorAll( '.mis-trigger' ).length );
		dbg( BLOG_WRAPPER_SEL + ':', document.querySelectorAll( BLOG_WRAPPER_SEL ).length );
		dbg( BLOG_CONTAINER_SEL + ':', document.querySelectorAll( BLOG_CONTAINER_SEL ).length );
		dbg( '.et_pb_post:', document.querySelectorAll( '.et_pb_post' ).length );
		dbg( '[data-loop-item]:', document.querySelectorAll( LOOP_ITEM_ATTR ).length );
		dbg( '.wp-pagenavi:', document.querySelectorAll( '.wp-pagenavi' ).length );
		dbg( '.pagination:', document.querySelectorAll( '.pagination' ).length );
		dbg( 'a[rel="next"]:', document.querySelectorAll( 'a[rel="next"]' ).length );

		const nextLink = document.querySelector( NEXT_LINK_SEL );
		dbg( 'Next-page link href:', nextLink ? nextLink.href : 'NONE' );

		const firstItem = document.querySelector( LOOP_ITEM_ATTR );
		if ( firstItem ) {
			dbg( 'First [data-loop-item] parent chain:' );
			let el = firstItem.parentElement;
			for ( let i = 0; el && i < 8; i++ ) {
				dbg( `  [${ i }]`, el.tagName, ( el.className || '' ).substring( 0, 120 ) );
				el = el.parentElement;
			}
		}

		const pag = document.querySelector( '.wp-pagenavi, .pagination' );
		if ( pag ) {
			dbg( 'Pagination HTML:', pag.outerHTML.substring( 0, 400 ) );
		}

		dbg( '─────────────────────────────────────────────' );
	}

	// ─── Main class ──────────────────────────────────────────────────────────────

	class MikhaelInfiniteScroll {
		constructor( trigger, config ) {
			this.trigger        = trigger;
			this.config         = config;
			this.mode           = null;
			this.postsContainer = null;
			this.itemSel        = null;
			this.nextUrl        = null;
			this.isLoading      = false;
			this.observer       = null;
			this.button         = null;
		}

		init() {
			dbg( 'init() — config:', this.config );

			const loopItems = Array.from( document.querySelectorAll( LOOP_ITEM_ATTR ) );

			if ( loopItems.length ) {
				this.mode           = 'loop';
				this.postsContainer = this._findLoopContainer( loopItems );
				this.itemSel        = LOOP_ITEM_ATTR;
				dbg( 'Mode: custom loop. Container:', this.postsContainer );
			} else {
				this.mode           = 'blog';
				const wrapper       = this._findBlogWrapper();
				this.postsContainer = wrapper ? wrapper.querySelector( BLOG_CONTAINER_SEL ) : null;
				this.itemSel        = BLOG_ITEMS_SEL;
				dbg( 'Mode: blog. Wrapper:', wrapper, '  postsContainer:', this.postsContainer );
			}

			if ( ! this.postsContainer ) {
				dbg( 'ABORT: could not resolve a posts container.' );
				return;
			}

			const paginationEl = document.querySelector( '.wp-pagenavi, .pagination' );
			this.nextUrl       = this._getNextUrl();
			dbg( 'paginationEl:', paginationEl, '  nextUrl:', this.nextUrl );

			if ( paginationEl ) {
				const moduleWrapper = paginationEl.closest( '.et_pb_module, .et_pb_row' ) || paginationEl;
				moduleWrapper.classList.add( 'mis-pagination-hidden' );
				dbg( 'Hid pagination wrapper:', moduleWrapper.className );
			}

			if ( ! this.nextUrl ) {
				dbg( 'No next-page link — single page or last page. Terminating.' );
				this._terminate();
				return;
			}

			if ( this.config.autoload ) {
				dbg( 'Trigger mode: IntersectionObserver' );
				this._initObserver();
			} else {
				dbg( 'Trigger mode: Load More button' );
				this._initButton();
			}
		}

		_findLoopContainer( items ) {
			if ( items.length === 1 ) return items[ 0 ].parentElement;

			let container = items[ 0 ].parentElement;
			while ( container && ! items.every( el => container.contains( el ) ) ) {
				container = container.parentElement;
			}
			return container;
		}

		_findBlogWrapper() {
			const selector = this.config.targetWrapper || BLOG_WRAPPER_SEL;
			const all      = Array.from( document.querySelectorAll( selector ) );
			dbg( 'Blog wrapper candidates for "' + selector + '":', all.length );
			if ( ! all.length ) return null;
			if ( all.length === 1 ) return all[ 0 ];

			const PRECEDING  = Node.DOCUMENT_POSITION_PRECEDING;
			const candidates = all.filter(
				el => this.trigger.compareDocumentPosition( el ) & PRECEDING
			);
			return candidates.length ? candidates[ candidates.length - 1 ] : all[ 0 ];
		}

		_getNextUrl() {
			const link = document.querySelector( NEXT_LINK_SEL );
			return link ? link.href : null;
		}

		_initButton() {
			const btn       = document.createElement( 'button' );
			btn.className   = 'mis-load-more';
			btn.textContent = this.config.buttonText;
			btn.addEventListener( 'click', () => this._loadMore() );
			this.button = btn;
			this.trigger.appendChild( btn );
			dbg( 'Button created and appended.' );
		}

		_initObserver() {
			this.observer = new IntersectionObserver(
				entries => {
					entries.forEach( entry => {
						if ( entry.isIntersecting ) this._loadMore();
					} );
				},
				{ rootMargin: '300px' }
			);
			this.observer.observe( this.trigger );
			dbg( 'IntersectionObserver attached.' );
		}

		async _loadMore() {
			if ( this.isLoading || ! this.nextUrl ) return;

			dbg( 'Fetching:', this.nextUrl );
			this.isLoading = true;
			this.trigger.classList.add( 'is-loading' );
			if ( this.button ) this.button.classList.add( 'is-loading' );

			try {
				const res      = await fetch( this.nextUrl );
				const html     = await res.text();
				const doc      = new DOMParser().parseFromString( html, 'text/html' );
				const newItems = Array.from( doc.querySelectorAll( this.itemSel ) );
				dbg( 'New items in response:', newItems.length, '  selector used:', this.itemSel );

				if ( ! newItems.length ) {
					dbg( 'No items found in response — terminating.' );
					this._terminate();
					return;
				}

				const existing = this.postsContainer.querySelectorAll( this.itemSel );
				const anchor   = existing.length ? existing[ existing.length - 1 ] : null;

				newItems.forEach( item => {
					if ( anchor ) {
						anchor.after( item );
					} else {
						this.postsContainer.appendChild( item );
					}
				} );

				const nextLink = doc.querySelector( NEXT_LINK_SEL );
				this.nextUrl   = nextLink ? nextLink.href : null;
				dbg( 'Next URL after load:', this.nextUrl );

				this._reinitDiviLinks( doc, newItems );

				document.body.dispatchEvent( new Event( 'post-load' ) );
				window.dispatchEvent( new CustomEvent( 'divi:setPaginatedContent', {
					detail: { container: this.postsContainer },
				} ) );

				if ( ! this.nextUrl ) this._terminate();

			} catch ( err ) {
				console.warn( '[MIS] fetch failed:', err );
			} finally {
				this.isLoading = false;
				this.trigger.classList.remove( 'is-loading' );
				if ( this.button ) this.button.classList.remove( 'is-loading' );
			}
		}

		_reinitDiviLinks( doc, newItems ) {
			const scriptEl = doc.getElementById( 'divi-script-library-link-js-extra' );
			if ( ! scriptEl ) return;

			const match = scriptEl.textContent.match( /var diviElementLinkData\s*=\s*(\[[\s\S]*?\]);/ );
			if ( ! match ) return;

			let linkData;
			try {
				linkData = JSON.parse( match[ 1 ] );
			} catch ( e ) {
				dbg( 'Failed to parse diviElementLinkData from fetched page:', e );
				return;
			}

			if ( ! linkData.length ) return;
			dbg( 'Attaching Divi links to', newItems.length, 'new items,', linkData.length, 'entries.' );

			linkData.forEach( entry => {
				if ( ! entry.class || ! entry.url || ! entry.target ) return;

				// The class value is a selector path like "et-db #et-boc .et-l .et_pb_row_1_tb_body".
				// The leaf (last token) is the class that lives on the row element itself.
				const parts    = entry.class.trim().split( /\s+/ );
				const lastPart = parts[ parts.length - 1 ];
				if ( ! lastPart.startsWith( '.' ) ) return;
				const leafClass = lastPart.slice( 1 );

				const url = entry.url.replace( /&#91;/g, '[' ).replace( /&#93;/g, ']' );

				newItems.forEach( item => {
					const targetEl = item.classList.contains( leafClass )
						? item
						: item.querySelector( '.' + leafClass );
					if ( ! targetEl ) return;

					targetEl.addEventListener( 'click', function ( e ) {
						if ( e.target.closest( 'a, button' ) ) return;
						e.stopPropagation();
						if ( entry.target === '_blank' ) {
							window.open( url );
						} else {
							window.location = url;
						}
					} );
				} );
			} );
		}

		_terminate() {
			dbg( 'Terminated — no more pages.' );
			if ( this.observer ) {
				this.observer.unobserve( this.trigger );
				this.observer.disconnect();
				this.observer = null;
			}
			this.trigger.classList.add( 'mis-done' );
		}
	}

	// ─── Bootstrapper ────────────────────────────────────────────────────────────

	function domReady( fn ) {
		if ( document.readyState !== 'loading' ) {
			fn();
		} else {
			document.addEventListener( 'DOMContentLoaded', fn );
		}
	}

	domReady( () => {
		dbg( 'domReady fired. readyState:', document.readyState );
		snapshotDOM();

		document.querySelectorAll( '.mis-trigger' ).forEach( trigger => {
			try {
				const config = JSON.parse( trigger.dataset.config );
				new MikhaelInfiniteScroll( trigger, config ).init();
			} catch ( e ) {
				console.warn( '[MIS] bad config on trigger:', trigger, e );
			}
		} );
	} );

} )();
