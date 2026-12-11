var fs   = require( 'fs' );
var path = require( 'path' );

module.exports = {

  ran_no : function ( min, max ){
    return Math.floor( Math.random() * ( max - min + 1 )) + min;
  },

  uid : function ( len ){
    var str     = '';
    var src     = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    var src_len = src.length;
    var i       = len;

    for( ; i-- ; ){
      str += src.charAt( this.ran_no( 0, src_len - 1 ));
    }

    return str;
  },

  forbidden : function ( res ){
    var body       = 'Forbidden';
    res.statusCode = 403;

    res.setHeader( 'Content-Type', 'text/plain' );
    res.setHeader( 'Content-Length', body.length );
    res.end( body );
  },

  // True when extracting `entryName` under `root` can only write inside `root`.
  isSafeArchiveEntry : function ( root, entryName ){
    var base     = path.resolve( root );
    var segments = String( entryName ).split( /[\\/]+/ ).filter( function ( s ){ return s && s !== '.'; });
    var current  = base;
    var target;

    if( !entryName || entryName.indexOf( '\0' ) !== -1 ) return false;
    if( /^([\\/]|[a-zA-Z]:)/.test( entryName )) return false;
    if( segments.indexOf( '..' ) !== -1 ) return false;

    target = path.resolve( base, segments.join( path.sep ));
    if( target !== base && target.indexOf( base + path.sep ) !== 0 ) return false;

    // Refuse to write through symlinks planted in the extraction folder (or the folder itself).
    for( var i = -1; i < segments.length; i++ ){
      if( i >= 0 ) current = path.join( current, segments[ i ]);
      try {
        if( fs.lstatSync( current ).isSymbolicLink()) return false;
      } catch ( e ){
        break;
      }
    }

    return true;
  }
};
