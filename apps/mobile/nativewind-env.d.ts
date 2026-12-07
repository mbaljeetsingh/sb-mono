/// <reference types="react-native-css/types" />

// `global.css` is imported for its side effect; react-native-css types
// `className` on the components but not the stylesheet import itself.
declare module '*.css';
