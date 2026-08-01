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
			const loopItems = Array.from( document.querySelectorAll( LOOP_ITEM_ATTR ) );

			if ( loopItems.length ) {
				this.mode           = 'loop';
				this.postsContainer = this._findLoopContainer( loopItems );
				this.itemSel        = LOOP_ITEM_ATTR;
			} else {
				this.mode           = 'blog';
				const wrapper       = this._findBlogWrapper();
				this.postsContainer = wrapper ? wrapper.querySelector( BLOG_CONTAINER_SEL ) : null;
				this.itemSel        = BLOG_ITEMS_SEL;
			}

			if ( ! this.postsContainer ) return;

			// For custom loops, pagination is a separate Divi module — search globally.
			const paginationEl = document.querySelector( '.wp-pagenavi, .pagination' );
			this.nextUrl       = this._getNextUrl();

			// Hide native pagination — we own navigation from here.
			if ( paginationEl ) {
				const moduleWrapper = paginationEl.closest( '.et_pb_module, .et_pb_row' ) || paginationEl;
				moduleWrapper.classList.add( 'mis-pagination-hidden' );
			}

			if ( ! this.nextUrl ) {
				this._terminate();
				return;
			}

			if ( this.config.autoload ) {
				this._initObserver();
			} else {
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
		}

		async _loadMore() {
			if ( this.isLoading || ! this.nextUrl ) return;

			this.isLoading = true;
			this.trigger.classList.add( 'is-loading' );
			if ( this.button ) this.button.classList.add( 'is-loading' );

			try {
				const res      = await fetch( this.nextUrl );
				const html     = await res.text();
				const doc      = new DOMParser().parseFromString( html, 'text/html' );
				const newItems = Array.from( doc.querySelectorAll( this.itemSel ) );

				if ( ! newItems.length ) {
					this._terminate();
					return;
				}

				// Insert after the last existing loop item.
				const existing = this.postsContainer.querySelectorAll( this.itemSel );
				const anchor   = existing.length ? existing[ existing.length - 1 ] : null;

				newItems.forEach( item => {
					if ( anchor ) {
						anchor.after( item );
					} else {
						this.postsContainer.appendChild( item );
					}
				} );

				// Advance the cursor from the fetched page's pagination.
				const nextLink = doc.querySelector( NEXT_LINK_SEL );
				this.nextUrl   = nextLink ? nextLink.href : null;

				// Signal Divi and third-party scripts to reinitialise new content.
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

		_terminate() {
			if ( this.observer ) {
				this.observer.unobserve( this.trigger );
				this.observer.disconnect();
				this.observer = null;
			}
			this.trigger.classList.add( 'mis-done' );
		}
	}

	function domReady( fn ) {
		if ( document.readyState !== 'loading' ) {
			fn();
		} else {
			document.addEventListener( 'DOMContentLoaded', fn );
		}
	}

	domReady( () => {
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
