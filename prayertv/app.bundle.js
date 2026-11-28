/* Chrome 47 polyfills for ES2016-2019 APIs the app/bundler use */
(function(){
  if (!Object.getOwnPropertyDescriptors) {
    Object.getOwnPropertyDescriptors = function(o){
      var r={}, k=Object.getOwnPropertyNames(o), i;
      for(i=0;i<k.length;i++) r[k[i]]=Object.getOwnPropertyDescriptor(o,k[i]);
      if(Object.getOwnPropertySymbols){var s=Object.getOwnPropertySymbols(o);for(i=0;i<s.length;i++)r[s[i]]=Object.getOwnPropertyDescriptor(o,s[i]);}
      return r;
    };
  }
  if (!Object.entries) Object.entries=function(o){return Object.keys(o).map(function(k){return [k,o[k]];});};
  if (!Object.values) Object.values=function(o){return Object.keys(o).map(function(k){return o[k];});};
  if (!Object.fromEntries) Object.fromEntries=function(it){var o={},a=Array.isArray(it)?it:Array.prototype.slice.call(it);a.forEach(function(p){o[p[0]]=p[1];});return o;};
  if (!String.prototype.padStart) String.prototype.padStart=function(l,p){var s=String(this);p=p===undefined?' ':String(p);while(s.length<l)s=p+s;return s.length>l?s.slice(s.length-l):s;};
  if (!String.prototype.padEnd) String.prototype.padEnd=function(l,p){var s=String(this);p=p===undefined?' ':String(p);while(s.length<l)s=s+p;return s.slice(0,Math.max(l,String(this).length));};
  if (!Array.prototype.includes) Array.prototype.includes=function(x){return this.indexOf(x)>=0;};
  if (!Array.prototype.flat) Array.prototype.flat=function(d){d=d===undefined?1:d;var o=[];this.forEach(function(v){if(Array.isArray(v)&&d>0)o=o.concat(v.flat(d-1));else o.push(v);});return o;};
  if (!Array.prototype.flatMap) Array.prototype.flatMap=function(f,t){return this.map(f,t).flat();};
})();
(function(){
  if (typeof NodeList !== 'undefined' && NodeList.prototype && !NodeList.prototype.forEach) NodeList.prototype.forEach = Array.prototype.forEach;
  if (typeof HTMLCollection !== 'undefined' && HTMLCollection.prototype && !HTMLCollection.prototype.forEach) HTMLCollection.prototype.forEach = Array.prototype.forEach;
  if (typeof DOMTokenList !== 'undefined' && DOMTokenList.prototype && !DOMTokenList.prototype.forEach) DOMTokenList.prototype.forEach = Array.prototype.forEach;
})();
(function(){
  function proto(C){return (C&&C.prototype)?C.prototype:null;}
  [typeof Element!=='undefined'?Element:null, typeof Document!=='undefined'?Document:null, typeof DocumentFragment!=='undefined'?DocumentFragment:null].forEach(function(C){
    var pr=proto(C); if(!pr) return;
    if(!pr.replaceChildren) pr.replaceChildren=function(){while(this.firstChild)this.removeChild(this.firstChild);for(var i=0;i<arguments.length;i++)this.appendChild(typeof arguments[i]==='string'?document.createTextNode(arguments[i]):arguments[i]);};
    if(!pr.append) pr.append=function(){for(var i=0;i<arguments.length;i++)this.appendChild(typeof arguments[i]==='string'?document.createTextNode(arguments[i]):arguments[i]);};
    if(!pr.prepend) pr.prepend=function(){var f=this.firstChild;for(var i=0;i<arguments.length;i++){var n=typeof arguments[i]==='string'?document.createTextNode(arguments[i]):arguments[i];this.insertBefore(n,f);}};
  });
})();
/**
 * Copyright (c) 2014-present, Facebook, Inc.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

var runtime = (function (exports) {
  "use strict";

  var Op = Object.prototype;
  var hasOwn = Op.hasOwnProperty;
  var defineProperty = Object.defineProperty || function (obj, key, desc) { obj[key] = desc.value; };
  var undefined; // More compressible than void 0.
  var $Symbol = typeof Symbol === "function" ? Symbol : {};
  var iteratorSymbol = $Symbol.iterator || "@@iterator";
  var asyncIteratorSymbol = $Symbol.asyncIterator || "@@asyncIterator";
  var toStringTagSymbol = $Symbol.toStringTag || "@@toStringTag";

  function define(obj, key, value) {
    Object.defineProperty(obj, key, {
      value: value,
      enumerable: true,
      configurable: true,
      writable: true
    });
    return obj[key];
  }
  try {
    // IE 8 has a broken Object.defineProperty that only works on DOM objects.
    define({}, "");
  } catch (err) {
    define = function(obj, key, value) {
      return obj[key] = value;
    };
  }

  function wrap(innerFn, outerFn, self, tryLocsList) {
    // If outerFn provided and outerFn.prototype is a Generator, then outerFn.prototype instanceof Generator.
    var protoGenerator = outerFn && outerFn.prototype instanceof Generator ? outerFn : Generator;
    var generator = Object.create(protoGenerator.prototype);
    var context = new Context(tryLocsList || []);

    // The ._invoke method unifies the implementations of the .next,
    // .throw, and .return methods.
    defineProperty(generator, "_invoke", { value: makeInvokeMethod(innerFn, self, context) });

    return generator;
  }
  exports.wrap = wrap;

  // Try/catch helper to minimize deoptimizations. Returns a completion
  // record like context.tryEntries[i].completion. This interface could
  // have been (and was previously) designed to take a closure to be
  // invoked without arguments, but in all the cases we care about we
  // already have an existing method we want to call, so there's no need
  // to create a new function object. We can even get away with assuming
  // the method takes exactly one argument, since that happens to be true
  // in every case, so we don't have to touch the arguments object. The
  // only additional allocation required is the completion record, which
  // has a stable shape and so hopefully should be cheap to allocate.
  function tryCatch(fn, obj, arg) {
    try {
      return { type: "normal", arg: fn.call(obj, arg) };
    } catch (err) {
      return { type: "throw", arg: err };
    }
  }

  var GenStateSuspendedStart = "suspendedStart";
  var GenStateSuspendedYield = "suspendedYield";
  var GenStateExecuting = "executing";
  var GenStateCompleted = "completed";

  // Returning this object from the innerFn has the same effect as
  // breaking out of the dispatch switch statement.
  var ContinueSentinel = {};

  // Dummy constructor functions that we use as the .constructor and
  // .constructor.prototype properties for functions that return Generator
  // objects. For full spec compliance, you may wish to configure your
  // minifier not to mangle the names of these two functions.
  function Generator() {}
  function GeneratorFunction() {}
  function GeneratorFunctionPrototype() {}

  // This is a polyfill for %IteratorPrototype% for environments that
  // don't natively support it.
  var IteratorPrototype = {};
  define(IteratorPrototype, iteratorSymbol, function () {
    return this;
  });

  var getProto = Object.getPrototypeOf;
  var NativeIteratorPrototype = getProto && getProto(getProto(values([])));
  if (NativeIteratorPrototype &&
      NativeIteratorPrototype !== Op &&
      hasOwn.call(NativeIteratorPrototype, iteratorSymbol)) {
    // This environment has a native %IteratorPrototype%; use it instead
    // of the polyfill.
    IteratorPrototype = NativeIteratorPrototype;
  }

  var Gp = GeneratorFunctionPrototype.prototype =
    Generator.prototype = Object.create(IteratorPrototype);
  GeneratorFunction.prototype = GeneratorFunctionPrototype;
  defineProperty(Gp, "constructor", { value: GeneratorFunctionPrototype, configurable: true });
  defineProperty(
    GeneratorFunctionPrototype,
    "constructor",
    { value: GeneratorFunction, configurable: true }
  );
  GeneratorFunction.displayName = define(
    GeneratorFunctionPrototype,
    toStringTagSymbol,
    "GeneratorFunction"
  );

  // Helper for defining the .next, .throw, and .return methods of the
  // Iterator interface in terms of a single ._invoke method.
  function defineIteratorMethods(prototype) {
    ["next", "throw", "return"].forEach(function(method) {
      define(prototype, method, function(arg) {
        return this._invoke(method, arg);
      });
    });
  }

  exports.isGeneratorFunction = function(genFun) {
    var ctor = typeof genFun === "function" && genFun.constructor;
    return ctor
      ? ctor === GeneratorFunction ||
        // For the native GeneratorFunction constructor, the best we can
        // do is to check its .name property.
        (ctor.displayName || ctor.name) === "GeneratorFunction"
      : false;
  };

  exports.mark = function(genFun) {
    if (Object.setPrototypeOf) {
      Object.setPrototypeOf(genFun, GeneratorFunctionPrototype);
    } else {
      genFun.__proto__ = GeneratorFunctionPrototype;
      define(genFun, toStringTagSymbol, "GeneratorFunction");
    }
    genFun.prototype = Object.create(Gp);
    return genFun;
  };

  // Within the body of any async function, `await x` is transformed to
  // `yield regeneratorRuntime.awrap(x)`, so that the runtime can test
  // `hasOwn.call(value, "__await")` to determine if the yielded value is
  // meant to be awaited.
  exports.awrap = function(arg) {
    return { __await: arg };
  };

  function AsyncIterator(generator, PromiseImpl) {
    function invoke(method, arg, resolve, reject) {
      var record = tryCatch(generator[method], generator, arg);
      if (record.type === "throw") {
        reject(record.arg);
      } else {
        var result = record.arg;
        var value = result.value;
        if (value &&
            typeof value === "object" &&
            hasOwn.call(value, "__await")) {
          return PromiseImpl.resolve(value.__await).then(function(value) {
            invoke("next", value, resolve, reject);
          }, function(err) {
            invoke("throw", err, resolve, reject);
          });
        }

        return PromiseImpl.resolve(value).then(function(unwrapped) {
          // When a yielded Promise is resolved, its final value becomes
          // the .value of the Promise<{value,done}> result for the
          // current iteration.
          result.value = unwrapped;
          resolve(result);
        }, function(error) {
          // If a rejected Promise was yielded, throw the rejection back
          // into the async generator function so it can be handled there.
          return invoke("throw", error, resolve, reject);
        });
      }
    }

    var previousPromise;

    function enqueue(method, arg) {
      function callInvokeWithMethodAndArg() {
        return new PromiseImpl(function(resolve, reject) {
          invoke(method, arg, resolve, reject);
        });
      }

      return previousPromise =
        // If enqueue has been called before, then we want to wait until
        // all previous Promises have been resolved before calling invoke,
        // so that results are always delivered in the correct order. If
        // enqueue has not been called before, then it is important to
        // call invoke immediately, without waiting on a callback to fire,
        // so that the async generator function has the opportunity to do
        // any necessary setup in a predictable way. This predictability
        // is why the Promise constructor synchronously invokes its
        // executor callback, and why async functions synchronously
        // execute code before the first await. Since we implement simple
        // async functions in terms of async generators, it is especially
        // important to get this right, even though it requires care.
        previousPromise ? previousPromise.then(
          callInvokeWithMethodAndArg,
          // Avoid propagating failures to Promises returned by later
          // invocations of the iterator.
          callInvokeWithMethodAndArg
        ) : callInvokeWithMethodAndArg();
    }

    // Define the unified helper method that is used to implement .next,
    // .throw, and .return (see defineIteratorMethods).
    defineProperty(this, "_invoke", { value: enqueue });
  }

  defineIteratorMethods(AsyncIterator.prototype);
  define(AsyncIterator.prototype, asyncIteratorSymbol, function () {
    return this;
  });
  exports.AsyncIterator = AsyncIterator;

  // Note that simple async functions are implemented on top of
  // AsyncIterator objects; they just return a Promise for the value of
  // the final result produced by the iterator.
  exports.async = function(innerFn, outerFn, self, tryLocsList, PromiseImpl) {
    if (PromiseImpl === void 0) PromiseImpl = Promise;

    var iter = new AsyncIterator(
      wrap(innerFn, outerFn, self, tryLocsList),
      PromiseImpl
    );

    return exports.isGeneratorFunction(outerFn)
      ? iter // If outerFn is a generator, return the full iterator.
      : iter.next().then(function(result) {
          return result.done ? result.value : iter.next();
        });
  };

  function makeInvokeMethod(innerFn, self, context) {
    var state = GenStateSuspendedStart;

    return function invoke(method, arg) {
      if (state === GenStateExecuting) {
        throw new Error("Generator is already running");
      }

      if (state === GenStateCompleted) {
        if (method === "throw") {
          throw arg;
        }

        // Be forgiving, per GeneratorResume behavior specified since ES2015:
        // ES2015 spec, step 3: https://262.ecma-international.org/6.0/#sec-generatorresume
        // Latest spec, step 2: https://tc39.es/ecma262/#sec-generatorresume
        return doneResult();
      }

      context.method = method;
      context.arg = arg;

      while (true) {
        var delegate = context.delegate;
        if (delegate) {
          var delegateResult = maybeInvokeDelegate(delegate, context);
          if (delegateResult) {
            if (delegateResult === ContinueSentinel) continue;
            return delegateResult;
          }
        }

        if (context.method === "next") {
          // Setting context._sent for legacy support of Babel's
          // function.sent implementation.
          context.sent = context._sent = context.arg;

        } else if (context.method === "throw") {
          if (state === GenStateSuspendedStart) {
            state = GenStateCompleted;
            throw context.arg;
          }

          context.dispatchException(context.arg);

        } else if (context.method === "return") {
          context.abrupt("return", context.arg);
        }

        state = GenStateExecuting;

        var record = tryCatch(innerFn, self, context);
        if (record.type === "normal") {
          // If an exception is thrown from innerFn, we leave state ===
          // GenStateExecuting and loop back for another invocation.
          state = context.done
            ? GenStateCompleted
            : GenStateSuspendedYield;

          if (record.arg === ContinueSentinel) {
            continue;
          }

          return {
            value: record.arg,
            done: context.done
          };

        } else if (record.type === "throw") {
          state = GenStateCompleted;
          // Dispatch the exception by looping back around to the
          // context.dispatchException(context.arg) call above.
          context.method = "throw";
          context.arg = record.arg;
        }
      }
    };
  }

  // Call delegate.iterator[context.method](context.arg) and handle the
  // result, either by returning a { value, done } result from the
  // delegate iterator, or by modifying context.method and context.arg,
  // setting context.delegate to null, and returning the ContinueSentinel.
  function maybeInvokeDelegate(delegate, context) {
    var methodName = context.method;
    var method = delegate.iterator[methodName];
    if (method === undefined) {
      // A .throw or .return when the delegate iterator has no .throw
      // method, or a missing .next method, always terminate the
      // yield* loop.
      context.delegate = null;

      // Note: ["return"] must be used for ES3 parsing compatibility.
      if (methodName === "throw" && delegate.iterator["return"]) {
        // If the delegate iterator has a return method, give it a
        // chance to clean up.
        context.method = "return";
        context.arg = undefined;
        maybeInvokeDelegate(delegate, context);

        if (context.method === "throw") {
          // If maybeInvokeDelegate(context) changed context.method from
          // "return" to "throw", let that override the TypeError below.
          return ContinueSentinel;
        }
      }
      if (methodName !== "return") {
        context.method = "throw";
        context.arg = new TypeError(
          "The iterator does not provide a '" + methodName + "' method");
      }

      return ContinueSentinel;
    }

    var record = tryCatch(method, delegate.iterator, context.arg);

    if (record.type === "throw") {
      context.method = "throw";
      context.arg = record.arg;
      context.delegate = null;
      return ContinueSentinel;
    }

    var info = record.arg;

    if (! info) {
      context.method = "throw";
      context.arg = new TypeError("iterator result is not an object");
      context.delegate = null;
      return ContinueSentinel;
    }

    if (info.done) {
      // Assign the result of the finished delegate to the temporary
      // variable specified by delegate.resultName (see delegateYield).
      context[delegate.resultName] = info.value;

      // Resume execution at the desired location (see delegateYield).
      context.next = delegate.nextLoc;

      // If context.method was "throw" but the delegate handled the
      // exception, let the outer generator proceed normally. If
      // context.method was "next", forget context.arg since it has been
      // "consumed" by the delegate iterator. If context.method was
      // "return", allow the original .return call to continue in the
      // outer generator.
      if (context.method !== "return") {
        context.method = "next";
        context.arg = undefined;
      }

    } else {
      // Re-yield the result returned by the delegate method.
      return info;
    }

    // The delegate iterator is finished, so forget it and continue with
    // the outer generator.
    context.delegate = null;
    return ContinueSentinel;
  }

  // Define Generator.prototype.{next,throw,return} in terms of the
  // unified ._invoke helper method.
  defineIteratorMethods(Gp);

  define(Gp, toStringTagSymbol, "Generator");

  // A Generator should always return itself as the iterator object when the
  // @@iterator function is called on it. Some browsers' implementations of the
  // iterator prototype chain incorrectly implement this, causing the Generator
  // object to not be returned from this call. This ensures that doesn't happen.
  // See https://github.com/facebook/regenerator/issues/274 for more details.
  define(Gp, iteratorSymbol, function() {
    return this;
  });

  define(Gp, "toString", function() {
    return "[object Generator]";
  });

  function pushTryEntry(locs) {
    var entry = { tryLoc: locs[0] };

    if (1 in locs) {
      entry.catchLoc = locs[1];
    }

    if (2 in locs) {
      entry.finallyLoc = locs[2];
      entry.afterLoc = locs[3];
    }

    this.tryEntries.push(entry);
  }

  function resetTryEntry(entry) {
    var record = entry.completion || {};
    record.type = "normal";
    delete record.arg;
    entry.completion = record;
  }

  function Context(tryLocsList) {
    // The root entry object (effectively a try statement without a catch
    // or a finally block) gives us a place to store values thrown from
    // locations where there is no enclosing try statement.
    this.tryEntries = [{ tryLoc: "root" }];
    tryLocsList.forEach(pushTryEntry, this);
    this.reset(true);
  }

  exports.keys = function(val) {
    var object = Object(val);
    var keys = [];
    for (var key in object) {
      keys.push(key);
    }
    keys.reverse();

    // Rather than returning an object with a next method, we keep
    // things simple and return the next function itself.
    return function next() {
      while (keys.length) {
        var key = keys.pop();
        if (key in object) {
          next.value = key;
          next.done = false;
          return next;
        }
      }

      // To avoid creating an additional object, we just hang the .value
      // and .done properties off the next function object itself. This
      // also ensures that the minifier will not anonymize the function.
      next.done = true;
      return next;
    };
  };

  function values(iterable) {
    if (iterable != null) {
      var iteratorMethod = iterable[iteratorSymbol];
      if (iteratorMethod) {
        return iteratorMethod.call(iterable);
      }

      if (typeof iterable.next === "function") {
        return iterable;
      }

      if (!isNaN(iterable.length)) {
        var i = -1, next = function next() {
          while (++i < iterable.length) {
            if (hasOwn.call(iterable, i)) {
              next.value = iterable[i];
              next.done = false;
              return next;
            }
          }

          next.value = undefined;
          next.done = true;

          return next;
        };

        return next.next = next;
      }
    }

    throw new TypeError(typeof iterable + " is not iterable");
  }
  exports.values = values;

  function doneResult() {
    return { value: undefined, done: true };
  }

  Context.prototype = {
    constructor: Context,

    reset: function(skipTempReset) {
      this.prev = 0;
      this.next = 0;
      // Resetting context._sent for legacy support of Babel's
      // function.sent implementation.
      this.sent = this._sent = undefined;
      this.done = false;
      this.delegate = null;

      this.method = "next";
      this.arg = undefined;

      this.tryEntries.forEach(resetTryEntry);

      if (!skipTempReset) {
        for (var name in this) {
          // Not sure about the optimal order of these conditions:
          if (name.charAt(0) === "t" &&
              hasOwn.call(this, name) &&
              !isNaN(+name.slice(1))) {
            this[name] = undefined;
          }
        }
      }
    },

    stop: function() {
      this.done = true;

      var rootEntry = this.tryEntries[0];
      var rootRecord = rootEntry.completion;
      if (rootRecord.type === "throw") {
        throw rootRecord.arg;
      }

      return this.rval;
    },

    dispatchException: function(exception) {
      if (this.done) {
        throw exception;
      }

      var context = this;
      function handle(loc, caught) {
        record.type = "throw";
        record.arg = exception;
        context.next = loc;

        if (caught) {
          // If the dispatched exception was caught by a catch block,
          // then let that catch block handle the exception normally.
          context.method = "next";
          context.arg = undefined;
        }

        return !! caught;
      }

      for (var i = this.tryEntries.length - 1; i >= 0; --i) {
        var entry = this.tryEntries[i];
        var record = entry.completion;

        if (entry.tryLoc === "root") {
          // Exception thrown outside of any try block that could handle
          // it, so set the completion value of the entire function to
          // throw the exception.
          return handle("end");
        }

        if (entry.tryLoc <= this.prev) {
          var hasCatch = hasOwn.call(entry, "catchLoc");
          var hasFinally = hasOwn.call(entry, "finallyLoc");

          if (hasCatch && hasFinally) {
            if (this.prev < entry.catchLoc) {
              return handle(entry.catchLoc, true);
            } else if (this.prev < entry.finallyLoc) {
              return handle(entry.finallyLoc);
            }

          } else if (hasCatch) {
            if (this.prev < entry.catchLoc) {
              return handle(entry.catchLoc, true);
            }

          } else if (hasFinally) {
            if (this.prev < entry.finallyLoc) {
              return handle(entry.finallyLoc);
            }

          } else {
            throw new Error("try statement without catch or finally");
          }
        }
      }
    },

    abrupt: function(type, arg) {
      for (var i = this.tryEntries.length - 1; i >= 0; --i) {
        var entry = this.tryEntries[i];
        if (entry.tryLoc <= this.prev &&
            hasOwn.call(entry, "finallyLoc") &&
            this.prev < entry.finallyLoc) {
          var finallyEntry = entry;
          break;
        }
      }

      if (finallyEntry &&
          (type === "break" ||
           type === "continue") &&
          finallyEntry.tryLoc <= arg &&
          arg <= finallyEntry.finallyLoc) {
        // Ignore the finally entry if control is not jumping to a
        // location outside the try/catch block.
        finallyEntry = null;
      }

      var record = finallyEntry ? finallyEntry.completion : {};
      record.type = type;
      record.arg = arg;

      if (finallyEntry) {
        this.method = "next";
        this.next = finallyEntry.finallyLoc;
        return ContinueSentinel;
      }

      return this.complete(record);
    },

    complete: function(record, afterLoc) {
      if (record.type === "throw") {
        throw record.arg;
      }

      if (record.type === "break" ||
          record.type === "continue") {
        this.next = record.arg;
      } else if (record.type === "return") {
        this.rval = this.arg = record.arg;
        this.method = "return";
        this.next = "end";
      } else if (record.type === "normal" && afterLoc) {
        this.next = afterLoc;
      }

      return ContinueSentinel;
    },

    finish: function(finallyLoc) {
      for (var i = this.tryEntries.length - 1; i >= 0; --i) {
        var entry = this.tryEntries[i];
        if (entry.finallyLoc === finallyLoc) {
          this.complete(entry.completion, entry.afterLoc);
          resetTryEntry(entry);
          return ContinueSentinel;
        }
      }
    },

    "catch": function(tryLoc) {
      for (var i = this.tryEntries.length - 1; i >= 0; --i) {
        var entry = this.tryEntries[i];
        if (entry.tryLoc === tryLoc) {
          var record = entry.completion;
          if (record.type === "throw") {
            var thrown = record.arg;
            resetTryEntry(entry);
          }
          return thrown;
        }
      }

      // The context.catch method must only be called with a location
      // argument that corresponds to a known catch block.
      throw new Error("illegal catch attempt");
    },

    delegateYield: function(iterable, resultName, nextLoc) {
      this.delegate = {
        iterator: values(iterable),
        resultName: resultName,
        nextLoc: nextLoc
      };

      if (this.method === "next") {
        // Deliberately forget the last sent value so that we don't
        // accidentally pass it on to the delegate.
        this.arg = undefined;
      }

      return ContinueSentinel;
    }
  };

  // Regardless of whether this script is executing as a CommonJS module
  // or not, return the runtime object so that we can declare the variable
  // regeneratorRuntime in the outer scope, which allows this module to be
  // injected easily by `bin/regenerator --include-runtime script.js`.
  return exports;

}(
  // If this script is executing as a CommonJS module, use module.exports
  // as the regeneratorRuntime namespace. Otherwise create a new empty
  // object. Either way, the resulting object will be used to initialize
  // the regeneratorRuntime variable at the top of this file.
  typeof module === "object" ? module.exports : {}
));

try {
  regeneratorRuntime = runtime;
} catch (accidentalStrictMode) {
  // This module should not be running in strict mode, so the above
  // assignment should always work unless something is misconfigured. Just
  // in case runtime.js accidentally runs in strict mode, in modern engines
  // we can explicitly access globalThis. In older engines we can escape
  // strict mode using a global Function call. This could conceivably fail
  // if a Content Security Policy forbids using Function, but in that case
  // the proper solution is to fix the accidental strict mode problem. If
  // you've misconfigured your bundler to force strict mode and applied a
  // CSP to forbid Function, and you're not willing to fix either of those
  // problems, please detail your unique predicament in a GitHub issue.
  if (typeof globalThis === "object") {
    globalThis.regeneratorRuntime = runtime;
  } else {
    Function("r", "regeneratorRuntime = r")(runtime);
  }
}
function _defineProperty(r, t, o) { return (t = _toPropertyKey(t)) in r ? Object.defineProperty(r, t, { value: o, enumerable: !0, configurable: !0, writable: !0 }) : r[t] = o, r; }
function _classCallCheck(a, n) { if (!(a instanceof n)) throw new TypeError("Cannot call a class as a function"); }
function _defineProperties(r, t) { for (var o = 0; o < t.length; o++) { var i = t[o]; i.enumerable = i.enumerable || !1, i.configurable = !0, "value" in i && (i.writable = !0), Object.defineProperty(r, _toPropertyKey(i.key), i); } }
function _createClass(e, r, t) { return r && _defineProperties(e.prototype, r), t && _defineProperties(e, t), Object.defineProperty(e, "prototype", { writable: !1 }), e; }
function _toPropertyKey(r) { var o = _toPrimitive(r, "string"); return "symbol" == _typeof(o) ? o : o + ""; }
function _toPrimitive(t, e) { if ("object" != _typeof(t) || !t) return t; var r; if ("undefined" != typeof Symbol && void 0 !== (r = t[Symbol.toPrimitive])) { var i = r.call(t, e || "default"); if ("object" != _typeof(i)) return i; throw new TypeError("@@toPrimitive must return a primitive value."); } return ("string" === e ? String : Number)(t); }
function _slicedToArray(e, i) { return _iterableToArrayLimit(e, i) || _unsupportedIterableToArray(e, i) || _nonIterableRest(); }
function _nonIterableRest() { throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); }
function _iterableToArrayLimit(r, t) { var e = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"]; if (Array.isArray(r) && (null == e || e === ("undefined" != typeof Symbol && [][Symbol.iterator]) || e === []["@@iterator"])) return r; if (null != e) { var l, n, i, a, u = [], o = !0, f = !1; try { if (i = (e = e.call(r)).next, 0 === t) { if (Object(e) !== e) return; o = !1; } else for (; !(o = (l = i.call(e)).done) && (u.push(l.value), u.length !== t); o = !0); } catch (r) { f = !0, n = r; } finally { try { if (!o && null != e.return && (a = e.return(), Object(a) !== a)) return; } finally { if (f) throw n; } } return u; } }
function _regenerator() { /*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE */ var r, e, o = "function" == typeof Symbol ? Symbol : {}, n = o.iterator || "@@iterator", a = o.toStringTag || "@@toStringTag"; function i(o, n, a, i) { var u = n && n.prototype instanceof Generator ? n : Generator, f = Object.create(u.prototype); return _regeneratorDefine2(f, "_invoke", function (t, o, n) { var a, i, u, f = 0, p = n || [], y = !1, G = { p: 0, n: 0, v: r, a: l, f: l.bind(r, 4), d: function d(t, e) { return a = t, i = 0, u = r, G.n = e, c; } }; function l(t, o) { for (i = t, u = o, e = 0; !y && f && !n && e < p.length; e++) { var n, a = p[e], l = G.p, F = a[2]; t > 3 ? (n = F === o) && (u = a[(i = a[4]) ? 5 : (i = 3, 3)], a[4] = a[5] = r) : a[0] <= l && ((n = t < 2 && l < a[1]) ? (i = 0, G.v = o, G.n = a[1]) : l < F && (n = t < 3 || a[0] > o || o > F) && (a[4] = t, a[5] = o, G.n = F, i = 0)); } if (n || t > 1) return c; throw y = !0, o; } return function (n, p, F) { if (f > 1) throw TypeError("Generator is already running"); for (y && 1 === p && l(p, F), i = p, u = F; (e = i < 2 ? r : u) || !y;) { a || (i ? (i > 1 && (G.n = i < 3 ? -1 : u), l(i, u)) : G.v = u); try { if (f = 2, a) { if (i || (n = "next"), e = a[n]) { if (!(e = e.call(a, u))) throw TypeError("iterator result is not an object"); if (!e.done) return e; u = e.value, i < 2 && (i = 0); } else 1 === i && (e = a.return) && e.call(a), i < 2 && (u = TypeError("The iterator does not provide a '" + n + "' method"), i = 1); a = r; } else if ((e = (y = G.n < 0) ? u : t.call(o, G)) !== c) break; } catch (t) { a = r, i = 1, u = t; } finally { f = 1; } } return { value: e, done: y }; }; }(o, a, i), !0), f; } var c = {}; function Generator() {} function GeneratorFunction() {} function GeneratorFunctionPrototype() {} e = Object.getPrototypeOf; var u = [][n] ? e(e([][n]())) : (_regeneratorDefine2(e = {}, n, function () { return this; }), e), f = GeneratorFunctionPrototype.prototype = Generator.prototype = Object.create(u); function p(r) { return Object.setPrototypeOf ? Object.setPrototypeOf(r, GeneratorFunctionPrototype) : (r.__proto__ = GeneratorFunctionPrototype, _regeneratorDefine2(r, a, "GeneratorFunction")), r.prototype = Object.create(f), r; } return GeneratorFunction.prototype = GeneratorFunctionPrototype, _regeneratorDefine2(f, "constructor", GeneratorFunctionPrototype), _regeneratorDefine2(GeneratorFunctionPrototype, "constructor", GeneratorFunction), GeneratorFunction.displayName = "GeneratorFunction", _regeneratorDefine2(GeneratorFunctionPrototype, a, "GeneratorFunction"), _regeneratorDefine2(f), _regeneratorDefine2(f, a, "Generator"), _regeneratorDefine2(f, n, function () { return this; }), _regeneratorDefine2(f, "toString", function () { return "[object Generator]"; }), (_regenerator = function _regenerator() { return { w: i, m: p }; })(); }
function _regeneratorDefine2(e, r, n, t) { var i = Object.defineProperty; try { i({}, "", {}); } catch (e) { i = 0; } _regeneratorDefine2 = function _regeneratorDefine(e, r, n, t) { function o(r, n) { _regeneratorDefine2(e, r, function (e) { return this._invoke(r, n, e); }); } r ? i ? i(e, r, { value: n, enumerable: !t, configurable: !t, writable: !t }) : e[r] = n : (o("next", 0), o("throw", 1), o("return", 2)); }, _regeneratorDefine2(e, r, n, t); }
function _toConsumableArray(t) { var m = _iterableToArray(t); return m === t ? _arrayLikeToArray(t) : m || _unsupportedIterableToArray(t) || _nonIterableSpread(); }
function _nonIterableSpread() { throw new TypeError("Invalid attempt to spread non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); }
function _iterableToArray(r) { var e = "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"]; if (Array.isArray(r) && (null == e || e === ("undefined" != typeof Symbol && [][Symbol.iterator]) || e === []["@@iterator"])) return r; if (null != e) { for (var t, o = [], a = e.call(r); !(t = a.next()).done;) o.push(t.value); return o; } }
function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
function _createForOfIteratorHelper(e, t) { var _n = "undefined" != typeof Symbol && e[Symbol.iterator] || e["@@iterator"]; if (!_n) { if (Array.isArray(e) || (_n = _unsupportedIterableToArray(e)) || t && e && "number" == typeof e.length) { _n && (e = _n); var o = 0, F = function F() {}; return { s: F, n: function n() { return o >= e.length ? { done: !0 } : { done: !1, value: e[o++] }; }, e: function e(r) { throw r; }, f: F }; } throw new TypeError("Invalid attempt to iterate non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); } var a, u, i = !0; return { s: function s() { _n = _n.call(e); }, n: function n() { i = !0; var r = _n.next(); return r.done ? { done: !0 } : { value: r.value, done: i = !1 }; }, e: function e(r) { a = !0, u = r; }, f: function f() { try { i || null == _n.return || _n.return(); } finally { if (a) throw u; } } }; }
function _unsupportedIterableToArray(t, e) { if (t) { if ("string" == typeof t) return _arrayLikeToArray(t, e); var o = {}.toString.call(t).slice(8, -1); return "Object" === o && t.constructor && (o = t.constructor.name), "Map" === o || "Set" === o ? Array.from(t) : "Arguments" === o || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(o) ? _arrayLikeToArray(t, e) : void 0; } }
function _arrayLikeToArray(r, a) { (null == a || a > r.length) && (a = r.length); for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e]; return n; }
(function () {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = function __defNormalProp(obj, key, value) {
    return key in obj ? __defProp(obj, key, {
      enumerable: true,
      configurable: true,
      writable: true,
      value: value
    }) : obj[key] = value;
  };
  var __spreadValues = function __spreadValues(a, b) {
    for (var prop in b || (b = {})) if (__hasOwnProp.call(b, prop)) __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols) {
      var _iterator = _createForOfIteratorHelper(__getOwnPropSymbols(b)),
        _step;
      try {
        for (_iterator.s(); !(_step = _iterator.n()).done;) {
          var prop = _step.value;
          if (__propIsEnum.call(b, prop)) __defNormalProp(a, prop, b[prop]);
        }
      } catch (err) {
        _iterator.e(err);
      } finally {
        _iterator.f();
      }
    }
    return a;
  };
  var __spreadProps = function __spreadProps(a, b) {
    return __defProps(a, __getOwnPropDescs(b));
  };
  var __async = function __async(__this, __arguments, generator) {
    return new Promise(function (resolve, reject) {
      var fulfilled = function fulfilled(value) {
        try {
          step(generator.next(value));
        } catch (e) {
          reject(e);
        }
      };
      var rejected = function rejected(value) {
        try {
          step(generator.throw(value));
        } catch (e) {
          reject(e);
        }
      };
      var step = function step(x) {
        return x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
      };
      step((generator = generator.apply(__this, __arguments)).next());
    });
  };

  // js/prayer-engine.js
  var METHODS = {
    ISNA: {
      name: "ISNA",
      fajr: 15,
      isha: 15
    },
    MWL: {
      name: "Muslim World League",
      fajr: 18,
      isha: 17
    },
    Egypt: {
      name: "Egyptian",
      fajr: 19.5,
      isha: 17.5
    },
    Karachi: {
      name: "Karachi",
      fajr: 18,
      isha: 18
    },
    UmmAlQura: {
      name: "Umm al-Qura",
      fajr: 18.5,
      ishaMinutes: 90
    }
  };
  var PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  var rad = function rad(d) {
    return d * Math.PI / 180;
  };
  var deg = function deg(r) {
    return r * 180 / Math.PI;
  };
  function julianDay(y, m, d) {
    if (m <= 2) {
      y -= 1;
      m += 12;
    }
    var A = Math.floor(y / 100),
      B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function sunPosition(jd) {
    var D = jd - 2451545;
    var g = rad((357.529 + 0.98560028 * D) % 360);
    var q = (280.459 + 0.98564736 * D) % 360;
    var L = rad((q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) % 360);
    var e = rad(23.439 - 36e-8 * D);
    var RA = deg(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L))) / 15;
    var decl = deg(Math.asin(Math.sin(e) * Math.sin(L)));
    var eqt = q / 15 - (RA % 24 + 24) % 24;
    return {
      decl: decl,
      eqt: eqt
    };
  }
  function tzOffsetHours(date, timeZone) {
    return -date.getTimezoneOffset() / 60;
  }
  function computeTimes(ymd, cfg2) {
    var method = METHODS[cfg2.method] || METHODS.ISNA;
    var noonUTCguess = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day, 12));
    var tz = tzOffsetHours(noonUTCguess, cfg2.timeZone);
    var jd = julianDay(ymd.year, ymd.month, ymd.day) - cfg2.lng / 360;
    var _sunPosition = sunPosition(jd),
      decl = _sunPosition.decl,
      eqt = _sunPosition.eqt;
    var lat = cfg2.lat;
    var noon = ((12 + tz - cfg2.lng / 15 - eqt) % 24 + 24) % 24;
    var hourAngle = function hourAngle(angle) {
      var v = (-Math.sin(rad(angle)) - Math.sin(rad(lat)) * Math.sin(rad(decl))) / (Math.cos(rad(lat)) * Math.cos(rad(decl)));
      if (v <= -1 || v >= 1) return NaN;
      return deg(Math.acos(v)) / 15;
    };
    var asrAngle = function asrAngle(f) {
      return -deg(Math.atan(1 / (f + Math.tan(Math.abs(rad(lat - decl))))));
    };
    var sunrise = noon - hourAngle(0.833);
    var sunset = noon + hourAngle(0.833);
    var fajr = noon - hourAngle(method.fajr);
    var isha = method.ishaMinutes ? sunset + method.ishaMinutes / 60 : noon + hourAngle(method.isha);
    var asr = noon + hourAngle(asrAngle(cfg2.asr === "hanafi" ? 2 : 1));
    var night = 24 - sunset + sunrise;
    var portion = function portion(angle) {
      if (cfg2.highLat === "midnight") return night / 2;
      if (cfg2.highLat === "seventh") return night / 7;
      return angle / 60 * night;
    };
    if (cfg2.highLat !== "none") {
      var fp = portion(method.fajr),
        ip = portion(method.isha || 17);
      if (isNaN(fajr) || sunrise - fajr > fp) fajr = sunrise - fp;
      if (isNaN(isha) || isha - sunset > ip) isha = sunset + ip;
    }
    var raw = {
      fajr: fajr,
      sunrise: sunrise,
      dhuhr: noon,
      asr: asr,
      maghrib: sunset,
      isha: isha
    };
    var offsets = cfg2.offsets || {};
    var times = {},
      local = {};
    for (var _i = 0, _Object$keys = Object.keys(raw); _i < _Object$keys.length; _i++) {
      var k = _Object$keys[_i];
      var h = raw[k] + (offsets[k] || 0) / 60;
      var totalMin = Math.round(h * 60);
      var d = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day, 0, totalMin) - tz * 36e5);
      times[k] = d;
      local[k] = String(Math.floor(totalMin / 60)).padStart(2, "0") + ":" + String(totalMin % 60).padStart(2, "0");
    }
    return {
      times: times,
      local: local
    };
  }
  function ymdInZone(date, timeZone) {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate()
    };
  }
  function nightTimes(ymd, cfg2) {
    var today = computeTimes(ymd, cfg2);
    var tmrUTC = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day + 1, 12));
    var tmr = ymdInZone(tmrUTC, cfg2.timeZone);
    var tomorrow = computeTimes(tmr, cfg2);
    var start = today.times.maghrib.getTime(),
      end = tomorrow.times.fajr.getTime();
    var third = (end - start) / 3;
    var mk = function mk(t2) {
      return new Date(Math.round(t2 / 6e4) * 6e4);
    };
    return {
      maghrib: today.times.maghrib,
      fajrNext: tomorrow.times.fajr,
      firstThirdEnd: mk(start + third),
      midnight: mk(start + (end - start) / 2),
      lastThirdStart: mk(start + 2 * third)
    };
  }
  function nextPrayer(now, cfg2) {
    var today = ymdInZone(now, cfg2.timeZone);
    var t2 = computeTimes(today, cfg2);
    var _iterator2 = _createForOfIteratorHelper(PRAYERS),
      _step2;
    try {
      for (_iterator2.s(); !(_step2 = _iterator2.n()).done;) {
        var p = _step2.value;
        if (t2.times[p] > now) return {
          name: p,
          at: t2.times[p],
          today: t2
        };
      }
    } catch (err) {
      _iterator2.e(err);
    } finally {
      _iterator2.f();
    }
    var tmr = ymdInZone(new Date(now.getTime() + 864e5), cfg2.timeZone);
    var t22 = computeTimes(tmr, cfg2);
    return {
      name: "fajr",
      at: t22.times.fajr,
      today: t2,
      tomorrow: true
    };
  }

  // js/cities.js
  var CITIES = [
  // Canada
  {
    id: "calgary",
    label: "Calgary, AB",
    lat: 51.0447,
    lng: -114.0719,
    tz: "America/Regina",
    method: "ISNA"
  }, {
    id: "edmonton",
    label: "Edmonton, AB",
    lat: 53.5461,
    lng: -113.4938,
    tz: "America/Regina",
    method: "ISNA"
  }, {
    id: "vancouver",
    label: "Vancouver, BC",
    lat: 49.2827,
    lng: -123.1207,
    tz: "America/Vancouver",
    method: "ISNA"
  }, {
    id: "saskatoon",
    label: "Saskatoon, SK",
    lat: 52.1332,
    lng: -106.67,
    tz: "America/Regina",
    method: "ISNA"
  }, {
    id: "winnipeg",
    label: "Winnipeg, MB",
    lat: 49.8951,
    lng: -97.1384,
    tz: "America/Winnipeg",
    method: "ISNA"
  }, {
    id: "toronto",
    label: "Toronto, ON",
    lat: 43.6532,
    lng: -79.3832,
    tz: "America/Toronto",
    method: "ISNA"
  }, {
    id: "ottawa",
    label: "Ottawa, ON",
    lat: 45.4215,
    lng: -75.6972,
    tz: "America/Toronto",
    method: "ISNA"
  }, {
    id: "montreal",
    label: "Montr\xE9al, QC",
    lat: 45.5017,
    lng: -73.5673,
    tz: "America/Toronto",
    method: "ISNA"
  }, {
    id: "halifax",
    label: "Halifax, NS",
    lat: 44.6488,
    lng: -63.5752,
    tz: "America/Halifax",
    method: "ISNA"
  },
  // USA
  {
    id: "newyork",
    label: "New York, NY",
    lat: 40.7128,
    lng: -74.006,
    tz: "America/New_York",
    method: "ISNA"
  }, {
    id: "chicago",
    label: "Chicago, IL",
    lat: 41.8781,
    lng: -87.6298,
    tz: "America/Chicago",
    method: "ISNA"
  }, {
    id: "houston",
    label: "Houston, TX",
    lat: 29.7604,
    lng: -95.3698,
    tz: "America/Chicago",
    method: "ISNA"
  }, {
    id: "dallas",
    label: "Dallas, TX",
    lat: 32.7767,
    lng: -96.797,
    tz: "America/Chicago",
    method: "ISNA"
  }, {
    id: "detroit",
    label: "Detroit, MI",
    lat: 42.3314,
    lng: -83.0458,
    tz: "America/Detroit",
    method: "ISNA"
  }, {
    id: "losangeles",
    label: "Los Angeles, CA",
    lat: 34.0522,
    lng: -118.2437,
    tz: "America/Los_Angeles",
    method: "ISNA"
  }, {
    id: "seattle",
    label: "Seattle, WA",
    lat: 47.6062,
    lng: -122.3321,
    tz: "America/Los_Angeles",
    method: "ISNA"
  }, {
    id: "minneapolis",
    label: "Minneapolis, MN",
    lat: 44.9778,
    lng: -93.265,
    tz: "America/Chicago",
    method: "ISNA"
  }, {
    id: "washington",
    label: "Washington, DC",
    lat: 38.9072,
    lng: -77.0369,
    tz: "America/New_York",
    method: "ISNA"
  },
  // UK / Europe
  {
    id: "london",
    label: "London, UK",
    lat: 51.5074,
    lng: -0.1278,
    tz: "Europe/London",
    method: "MWL"
  }, {
    id: "birmingham",
    label: "Birmingham, UK",
    lat: 52.4862,
    lng: -1.8904,
    tz: "Europe/London",
    method: "MWL"
  }, {
    id: "manchester",
    label: "Manchester, UK",
    lat: 53.4808,
    lng: -2.2426,
    tz: "Europe/London",
    method: "MWL"
  }, {
    id: "paris",
    label: "Paris, France",
    lat: 48.8566,
    lng: 2.3522,
    tz: "Europe/Paris",
    method: "MWL"
  }, {
    id: "berlin",
    label: "Berlin, Germany",
    lat: 52.52,
    lng: 13.405,
    tz: "Europe/Berlin",
    method: "MWL"
  }, {
    id: "amsterdam",
    label: "Amsterdam, NL",
    lat: 52.3676,
    lng: 4.9041,
    tz: "Europe/Amsterdam",
    method: "MWL"
  }, {
    id: "brussels",
    label: "Brussels, BE",
    lat: 50.8503,
    lng: 4.3517,
    tz: "Europe/Brussels",
    method: "MWL"
  }, {
    id: "stockholm",
    label: "Stockholm, SE",
    lat: 59.3293,
    lng: 18.0686,
    tz: "Europe/Stockholm",
    method: "MWL"
  }, {
    id: "istanbul",
    label: "Istanbul, T\xFCrkiye",
    lat: 41.0082,
    lng: 28.9784,
    tz: "Europe/Istanbul",
    method: "MWL"
  },
  // Middle East / Africa
  {
    id: "makkah",
    label: "Makkah, KSA",
    lat: 21.3891,
    lng: 39.8579,
    tz: "Asia/Riyadh",
    method: "UmmAlQura"
  }, {
    id: "madinah",
    label: "Madinah, KSA",
    lat: 24.5247,
    lng: 39.5692,
    tz: "Asia/Riyadh",
    method: "UmmAlQura"
  }, {
    id: "riyadh",
    label: "Riyadh, KSA",
    lat: 24.7136,
    lng: 46.6753,
    tz: "Asia/Riyadh",
    method: "UmmAlQura"
  }, {
    id: "jeddah",
    label: "Jeddah, KSA",
    lat: 21.4858,
    lng: 39.1925,
    tz: "Asia/Riyadh",
    method: "UmmAlQura"
  }, {
    id: "dubai",
    label: "Dubai, UAE",
    lat: 25.2048,
    lng: 55.2708,
    tz: "Asia/Dubai",
    method: "MWL"
  }, {
    id: "abudhabi",
    label: "Abu Dhabi, UAE",
    lat: 24.4539,
    lng: 54.3773,
    tz: "Asia/Dubai",
    method: "MWL"
  }, {
    id: "doha",
    label: "Doha, Qatar",
    lat: 25.2854,
    lng: 51.531,
    tz: "Asia/Qatar",
    method: "MWL"
  }, {
    id: "kuwait",
    label: "Kuwait City",
    lat: 29.3759,
    lng: 47.9774,
    tz: "Asia/Kuwait",
    method: "MWL"
  }, {
    id: "muscat",
    label: "Muscat, Oman",
    lat: 23.588,
    lng: 58.3829,
    tz: "Asia/Muscat",
    method: "MWL"
  }, {
    id: "amman",
    label: "Amman, Jordan",
    lat: 31.9454,
    lng: 35.9284,
    tz: "Asia/Amman",
    method: "MWL"
  }, {
    id: "beirut",
    label: "Beirut, Lebanon",
    lat: 33.8938,
    lng: 35.5018,
    tz: "Asia/Beirut",
    method: "MWL"
  }, {
    id: "damascus",
    label: "Damascus, Syria",
    lat: 33.5138,
    lng: 36.2765,
    tz: "Asia/Damascus",
    method: "MWL"
  }, {
    id: "baghdad",
    label: "Baghdad, Iraq",
    lat: 33.3152,
    lng: 44.3661,
    tz: "Asia/Baghdad",
    method: "MWL"
  }, {
    id: "jerusalem",
    label: "Al-Quds",
    lat: 31.7683,
    lng: 35.2137,
    tz: "Asia/Jerusalem",
    method: "MWL"
  }, {
    id: "cairo",
    label: "Cairo, Egypt",
    lat: 30.0444,
    lng: 31.2357,
    tz: "Africa/Cairo",
    method: "Egypt"
  }, {
    id: "alexandria",
    label: "Alexandria, Egypt",
    lat: 31.2001,
    lng: 29.9187,
    tz: "Africa/Cairo",
    method: "Egypt"
  }, {
    id: "khartoum",
    label: "Khartoum, Sudan",
    lat: 15.5007,
    lng: 32.5599,
    tz: "Africa/Khartoum",
    method: "Egypt"
  }, {
    id: "casablanca",
    label: "Casablanca, Morocco",
    lat: 33.5731,
    lng: -7.5898,
    tz: "Africa/Casablanca",
    method: "MWL"
  }, {
    id: "algiers",
    label: "Algiers, Algeria",
    lat: 36.7538,
    lng: 3.0588,
    tz: "Africa/Algiers",
    method: "MWL"
  }, {
    id: "tunis",
    label: "Tunis, Tunisia",
    lat: 36.8065,
    lng: 10.1815,
    tz: "Africa/Tunis",
    method: "MWL"
  }, {
    id: "tripoli",
    label: "Tripoli, Libya",
    lat: 32.8872,
    lng: 13.1913,
    tz: "Africa/Tripoli",
    method: "MWL"
  }, {
    id: "nairobi",
    label: "Nairobi, Kenya",
    lat: -1.2921,
    lng: 36.8219,
    tz: "Africa/Nairobi",
    method: "MWL"
  }, {
    id: "lagos",
    label: "Lagos, Nigeria",
    lat: 6.5244,
    lng: 3.3792,
    tz: "Africa/Lagos",
    method: "MWL"
  }, {
    id: "johannesburg",
    label: "Johannesburg, SA",
    lat: -26.2041,
    lng: 28.0473,
    tz: "Africa/Johannesburg",
    method: "MWL"
  },
  // South / Southeast Asia, Oceania
  {
    id: "karachi",
    label: "Karachi, Pakistan",
    lat: 24.8607,
    lng: 67.0011,
    tz: "Asia/Karachi",
    method: "Karachi"
  }, {
    id: "lahore",
    label: "Lahore, Pakistan",
    lat: 31.5204,
    lng: 74.3587,
    tz: "Asia/Karachi",
    method: "Karachi"
  }, {
    id: "islamabad",
    label: "Islamabad, Pakistan",
    lat: 33.6844,
    lng: 73.0479,
    tz: "Asia/Karachi",
    method: "Karachi"
  }, {
    id: "delhi",
    label: "Delhi, India",
    lat: 28.6139,
    lng: 77.209,
    tz: "Asia/Kolkata",
    method: "Karachi"
  }, {
    id: "mumbai",
    label: "Mumbai, India",
    lat: 19.076,
    lng: 72.8777,
    tz: "Asia/Kolkata",
    method: "Karachi"
  }, {
    id: "hyderabad",
    label: "Hyderabad, India",
    lat: 17.385,
    lng: 78.4867,
    tz: "Asia/Kolkata",
    method: "Karachi"
  }, {
    id: "dhaka",
    label: "Dhaka, Bangladesh",
    lat: 23.8103,
    lng: 90.4125,
    tz: "Asia/Dhaka",
    method: "Karachi"
  }, {
    id: "kualalumpur",
    label: "Kuala Lumpur, MY",
    lat: 3.139,
    lng: 101.6869,
    tz: "Asia/Kuala_Lumpur",
    method: "MWL"
  }, {
    id: "jakarta",
    label: "Jakarta, Indonesia",
    lat: -6.2088,
    lng: 106.8456,
    tz: "Asia/Jakarta",
    method: "MWL"
  }, {
    id: "singapore",
    label: "Singapore",
    lat: 1.3521,
    lng: 103.8198,
    tz: "Asia/Singapore",
    method: "MWL"
  }, {
    id: "sydney",
    label: "Sydney, Australia",
    lat: -33.8688,
    lng: 151.2093,
    tz: "Australia/Sydney",
    method: "MWL"
  }, {
    id: "melbourne",
    label: "Melbourne, Australia",
    lat: -37.8136,
    lng: 144.9631,
    tz: "Australia/Melbourne",
    method: "MWL"
  }];
  var cityById = function cityById(id) {
    return CITIES.find(function (c) {
      return c.id === id;
    }) || CITIES[0];
  };

  // js/settings.js
  var KEY = "prayertv.settings.v2";
  var DEFAULTS = {
    lang: "en",
    // 'en' | 'ar'
    method: "Egypt",
    asr: "standard",
    // 'standard' | 'hanafi'
    highLat: "angle",
    // 'angle' | 'midnight' | 'seventh' | 'none'
    offsets: {
      fajr: 0,
      dhuhr: 0,
      asr: 0,
      maghrib: 0,
      isha: 0
    },
    hijriOffset: 0,
    // manual ±days
    clock24: false,
    hadithMode: "both",
    // 'both' | 'ar' | 'en' | 'off'
    hadithRotate: "prayer",
    // 'prayer' | 'daily' | 'hourly'
    idleDimMinutes: 10,
    // dim after N minutes without remote input (0 = never)
    idleDimLevel: 0.5,
    // 0..0.9 how dark
    pixelShift: true,
    showVerse: true,
    showNight: true,
    autoAdhan: true,
    piUrl: "http://prayerpi.local:8750",
    // Raspberry Pi listener (blank = none)
    tvVolume: {
      fajr: 8,
      dhuhr: 10,
      asr: 10,
      maghrib: 10,
      isha: 10
    },
    // TV master volume set by the Raspberry Pi (not used by the app itself)
    keepAlive: false,
    // off: let LG's own screensaver/OLED protection run. Turn on to block it with silent audio.
    quiet: {
      enabled: true,
      start: 23,
      end: 6,
      dimLevel: 0.85
    },
    // quiet hours: no chime, stronger dim
    chime: {
      enabled: true,
      everyMinutes: 30,
      volume: 0.6,
      src: "media/chime.mp3"
    },
    // master switch for scheduled playback
    sequence: null,
    // per-prayer playback config; null = DEFAULT_SEQUENCE from sequencer.js
    // Alberta Time = UTC-6 year-round since Nov 1 2026. The TV's tz tables for America/Edmonton may be stale,
    // so we use America/Regina (also UTC-6 year-round, stable for decades) to get the same wall clock reliably.
    cityId: "cairo",
    location: {
      lat: 30.0444,
      lng: 31.2357,
      timeZone: "Africa/Cairo",
      label: "Cairo"
    }
  };
  function deepMerge(a, b) {
    var out = __spreadValues({}, a);
    for (var _i2 = 0, _Object$keys2 = Object.keys(b || {}); _i2 < _Object$keys2.length; _i2++) {
      var k = _Object$keys2[_i2];
      out[k] = b[k] && _typeof(b[k]) === "object" && !Array.isArray(b[k]) ? deepMerge(a[k] || {}, b[k]) : b[k];
    }
    return out;
  }
  function loadSettings() {
    var s;
    try {
      s = deepMerge(DEFAULTS, JSON.parse(localStorage.getItem(KEY) || "{}"));
    } catch (e) {
      s = deepMerge(DEFAULTS, {});
    }
    if ((s.settingsVersion || 0) < 2) {
      for (var _i3 = 0, _arr = ["dhuhr", "asr", "maghrib", "isha"]; _i3 < _arr.length; _i3++) {
        var p = _arr[_i3];
        if (s.tvVolume[p] === 15) s.tvVolume[p] = 10;
      }
      s.settingsVersion = 2;
      saveSettings(s);
    }
    return s;
  }
  function saveSettings(s) {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch (e) {}
  }
  function settingDefs(t2) {
    var cyc = function cyc(list) {
      return {
        type: "cycle",
        list: list
      };
    };
    var num = function num(min, max, step) {
      return {
        type: "num",
        min: min,
        max: max,
        step: step
      };
    };
    return [{
      id: "openQuran",
      label: t2("s_quran"),
      type: "action"
    }, __spreadProps(__spreadValues({
      id: "lang",
      label: t2("s_lang")
    }, cyc(["en", "ar"])), {
      show: function show(v) {
        return v === "ar" ? "\u0627\u0644\u0639\u0631\u0628\u064A\u0629" : "English";
      }
    }), __spreadProps(__spreadValues({
      id: "cityId",
      label: t2("s_city")
    }, cyc(CITIES.map(function (c) {
      return c.id;
    }))), {
      show: function show(v) {
        return (CITIES.find(function (c) {
          return c.id === v;
        }) || CITIES[0]).label;
      }
    }), __spreadValues({
      id: "method",
      label: t2("s_method")
    }, cyc(["ISNA", "MWL", "Egypt", "Karachi", "UmmAlQura"])), __spreadProps(__spreadValues({
      id: "asr",
      label: t2("s_asr")
    }, cyc(["standard", "hanafi"])), {
      show: function show(v) {
        return t2("asr_" + v);
      }
    }), __spreadProps(__spreadValues({
      id: "highLat",
      label: t2("s_highlat")
    }, cyc(["angle", "midnight", "seventh", "none"])), {
      show: function show(v) {
        return t2("hl_" + v);
      }
    }), __spreadProps(__spreadValues({
      id: "offsets.fajr",
      label: t2("off_fajr")
    }, num(-30, 30, 1)), {
      show: function show(v) {
        return (v > 0 ? "+" : "") + v + " min";
      }
    }), __spreadProps(__spreadValues({
      id: "offsets.dhuhr",
      label: t2("off_dhuhr")
    }, num(-30, 30, 1)), {
      show: function show(v) {
        return (v > 0 ? "+" : "") + v + " min";
      }
    }), __spreadProps(__spreadValues({
      id: "offsets.asr",
      label: t2("off_asr")
    }, num(-30, 30, 1)), {
      show: function show(v) {
        return (v > 0 ? "+" : "") + v + " min";
      }
    }), __spreadProps(__spreadValues({
      id: "offsets.maghrib",
      label: t2("off_maghrib")
    }, num(-30, 30, 1)), {
      show: function show(v) {
        return (v > 0 ? "+" : "") + v + " min";
      }
    }), __spreadProps(__spreadValues({
      id: "offsets.isha",
      label: t2("off_isha")
    }, num(-30, 30, 1)), {
      show: function show(v) {
        return (v > 0 ? "+" : "") + v + " min";
      }
    }), __spreadProps(__spreadValues({
      id: "hijriOffset",
      label: t2("s_hijri")
    }, num(-3, 3, 1)), {
      show: function show(v) {
        return (v > 0 ? "+" : "") + v + " " + t2("days");
      }
    }), __spreadProps(__spreadValues({
      id: "clock24",
      label: t2("s_clock")
    }, cyc([false, true])), {
      show: function show(v) {
        return v ? "24h" : "12h";
      }
    }), __spreadProps(__spreadValues({
      id: "showVerse",
      label: t2("s_verse")
    }, cyc([true, false])), {
      show: function show(v) {
        return v ? t2("on") : t2("off");
      }
    }), __spreadProps(__spreadValues({
      id: "showNight",
      label: t2("s_night")
    }, cyc([true, false])), {
      show: function show(v) {
        return v ? t2("on") : t2("off");
      }
    }), {
      id: "downloadLib",
      label: t2("s_download_lib"),
      type: "action"
    }, __spreadProps(__spreadValues({
      id: "hadithMode",
      label: t2("s_hadith")
    }, cyc(["both", "ar", "en", "off"])), {
      show: function show(v) {
        return t2("hm_" + v);
      }
    }), __spreadProps(__spreadValues({
      id: "hadithRotate",
      label: t2("s_hadith_rotate")
    }, cyc(["prayer", "daily", "hourly"])), {
      show: function show(v) {
        return t2("hr_" + v);
      }
    }), __spreadProps(__spreadValues({
      id: "idleDimMinutes",
      label: t2("s_dim")
    }, num(0, 60, 5)), {
      show: function show(v) {
        return v === 0 ? t2("never") : v + " min";
      }
    }), __spreadProps(__spreadValues({
      id: "idleDimLevel",
      label: t2("s_dim_level")
    }, num(0.2, 0.9, 0.1)), {
      show: function show(v) {
        return Math.round(v * 100) + "%";
      }
    }), __spreadProps(__spreadValues({
      id: "pixelShift",
      label: t2("s_shift")
    }, cyc([true, false])), {
      show: function show(v) {
        return v ? t2("on") : t2("off");
      }
    }), __spreadProps(__spreadValues({
      id: "quiet.enabled",
      label: t2("s_quiet")
    }, cyc([true, false])), {
      show: function show(v) {
        return v ? t2("on") : t2("off");
      }
    }), __spreadProps(__spreadValues({
      id: "quiet.start",
      label: t2("s_quiet_start")
    }, num(0, 23, 1)), {
      show: function show(v) {
        return String(v).padStart(2, "0") + ":00";
      },
      sub: true
    }), __spreadProps(__spreadValues({
      id: "quiet.end",
      label: t2("s_quiet_end")
    }, num(0, 23, 1)), {
      show: function show(v) {
        return String(v).padStart(2, "0") + ":00";
      },
      sub: true
    }), __spreadProps(__spreadValues({
      id: "quiet.dimLevel",
      label: t2("s_quiet_dim")
    }, num(0.3, 0.95, 0.05)), {
      show: function show(v) {
        return Math.round(v * 100) + "%";
      },
      sub: true
    }), __spreadProps(__spreadValues({
      id: "chime.enabled",
      label: t2("s_chime")
    }, cyc([true, false])), {
      show: function show(v) {
        return v ? t2("on") : t2("off");
      }
    }), __spreadProps(__spreadValues({
      id: "chime.everyMinutes",
      label: t2("s_chime_every")
    }, cyc([15, 30, 60])), {
      show: function show(v) {
        return v + " min";
      },
      sub: true
    }), __spreadProps(__spreadValues({
      id: "chime.volume",
      label: t2("s_chime_vol")
    }, num(0.1, 1, 0.1)), {
      show: function show(v) {
        return Math.round(v * 100) + "%";
      },
      sub: true
    }), __spreadProps(__spreadValues({
      id: "keepAlive",
      label: t2("s_keepalive")
    }, cyc([true, false])), {
      show: function show(v) {
        return v ? t2("on") : t2("off");
      }
    }), __spreadProps(__spreadValues({
      id: "autoAdhan",
      label: t2("sched_on")
    }, cyc([true, false])), {
      show: function show(v) {
        return v ? t2("on") : t2("off");
      }
    })].concat(_toConsumableArray(["fajr", "dhuhr", "asr", "maghrib", "isha"].flatMap(function (p) {
      return [__spreadProps(__spreadValues({
        id: "sequence.".concat(p, ".enabled"),
        label: "".concat(t2(p), " \xB7 ").concat(t2("sq_enabled"))
      }, cyc([true, false])), {
        show: function show(v) {
          return v ? t2("on") : t2("off");
        }
      }), __spreadProps(__spreadValues({
        id: "tvVolume.".concat(p),
        label: "".concat(t2(p), " \xB7 ").concat(t2("sq_tv_volume"))
      }, num(0, 100, 1)), {
        show: function show(v) {
          return v;
        },
        sub: true
      }), __spreadProps(__spreadValues({
        id: "sequence.".concat(p, ".volume"),
        label: "".concat(t2(p), " \xB7 ").concat(t2("sq_volume"))
      }, num(0.1, 1, 0.1)), {
        show: function show(v) {
          return Math.round(v * 100) + "%";
        },
        sub: true
      }), __spreadProps(__spreadValues({
        id: "sequence.".concat(p, ".duaaVolume"),
        label: "".concat(t2(p), " \xB7 ").concat(t2("sq_duaa_volume"))
      }, num(0.1, 1, 0.1)), {
        show: function show(v) {
          return Math.round(v * 100) + "%";
        },
        sub: true
      }), __spreadProps(__spreadValues({
        id: "sequence.".concat(p, ".duaaEnabled"),
        label: "".concat(t2(p), " \xB7 ").concat(t2("sq_duaa"))
      }, cyc([true, false])), {
        show: function show(v) {
          return v ? t2("on") : t2("off");
        },
        sub: true
      }), __spreadProps(__spreadValues({
        id: "sequence.".concat(p, ".delayBeforeDuaa"),
        label: "".concat(t2(p), " \xB7 ").concat(t2("sq_delay"))
      }, num(0, 600, 15)), {
        show: function show(v) {
          return v + " " + t2("sec");
        },
        sub: true
      })];
    })));
  }
  function getPath(obj, path) {
    return path.split(".").reduce(function (o, k) {
      return o == null ? o : o[k];
    }, obj);
  }
  function setPath(obj, path, val) {
    var _a;
    var ks = path.split(".");
    var o = obj;
    var _iterator3 = _createForOfIteratorHelper(ks.slice(0, -1)),
      _step3;
    try {
      for (_iterator3.s(); !(_step3 = _iterator3.n()).done;) {
        var k = _step3.value;
        o = o[k] = (_a = o[k]) != null ? _a : {};
      }
    } catch (err) {
      _iterator3.e(err);
    } finally {
      _iterator3.f();
    }
    o[ks[ks.length - 1]] = val;
  }

  // js/i18n.js
  var STR = {
    en: {
      next: "Next Prayer",
      fajr: "Fajr",
      sunrise: "Sunrise",
      dhuhr: "Dhuhr",
      asr: "Asr",
      maghrib: "Maghrib",
      isha: "Isha",
      hadith_title: "Hadith of the Day",
      hadith_none: "Hadith library not loaded yet \u2014 see status line below",
      hint_settings: "Settings",
      hint_lang: "Language",
      hint_hadith: "Hide Hadith",
      hint_browse: "Browse Hadith",
      settings_title: "Settings",
      settings_hint: "\u25B2 \u25BC choose  \xB7  \u25C0 \u25B6 change  \xB7  Back to close",
      s_lang: "Language",
      s_city: "City",
      s_method: "Calculation method",
      s_asr: "Asr method",
      s_highlat: "High-latitude rule",
      off_fajr: "Fajr offset",
      off_dhuhr: "Dhuhr offset",
      off_asr: "Asr offset",
      off_maghrib: "Maghrib offset",
      off_isha: "Isha offset",
      s_hijri: "Hijri adjustment",
      days: "days",
      s_clock: "Clock format",
      s_hadith: "Hadith display",
      s_hadith_rotate: "Hadith rotation",
      s_dim: "Dim when idle after",
      s_dim_level: "Dim strength",
      s_shift: "Pixel shift",
      never: "Never",
      on: "On",
      off: "Off",
      asr_standard: "Standard",
      asr_hanafi: "Hanafi",
      hl_angle: "Angle-based",
      hl_midnight: "Middle of night",
      hl_seventh: "One-seventh of night",
      hl_none: "None",
      hm_both: "Arabic + English",
      hm_ar: "Arabic only",
      hm_en: "English only",
      hm_off: "Hidden",
      hr_prayer: "After each prayer",
      hr_daily: "Daily",
      hr_hourly: "Hourly",
      verse_title: "Verse of the Day",
      s_verse: "Verse of the day",
      s_night: "Night times strip",
      night_mid: "Islamic midnight",
      night_last: "Last third begins",
      night_first: "First third ends",
      grade: "Grade",
      tomorrow: "tomorrow",
      until: "Time Until Adhan",
      hours: "Hours",
      minutes: "Minutes",
      seconds: "Seconds",
      in_: "in",
      sq_duaa_volume: "Duaa volume",
      s_quiet: "Quiet hours",
      s_quiet_start: "Quiet from",
      s_quiet_end: "Quiet until",
      s_quiet_dim: "Quiet-hours dim",
      verse_none: "Verse library not loaded yet \u2014 see status line below",
      s_quran: "Quran \u2014 read & listen",
      s_download_lib: "Download Hadith & Quran library now",
      lib_downloading: "Downloading Hadith & Quran library\u2026",
      lib_done: "Library ready",
      lib_failed: "Library download failed",
      verses: "verses",
      s_keepalive: "Prevent screensaver (silent audio)",
      s_chime: "Chime",
      s_chime_every: "Chime every",
      s_chime_vol: "Chime volume",
      hint_sim: "Play now",
      sim_title: "Simulation \u2014 play now",
      sim_hint: "\u25B2 \u25BC choose  \xB7  OK play  \xB7  Back to close",
      seq_hint: "Back = stop",
      seq_countdown: "Adhan begins in",
      seq_adhan: "Adhan",
      seq_duaa: "Duaa after Adhan",
      seq_wait: "Pause",
      seq_extra: "Reminder",
      sim_full: "full sequence (with 30 s countdown)",
      sim_adhan_only: "Adhan only",
      sim_duaa_only: "Duaa only",
      sq_enabled: "Adhan enabled",
      sq_volume: "Volume",
      sq_tv_volume: "TV master volume (Pi)",
      sq_duaa: "Duaa after Adhan",
      sq_delay: "Delay before Duaa",
      sq_return: "Return to dashboard",
      sec: "s",
      sched_on: "Automatic Adhan",
      fired_at: "Played",
      devmode_warn: "Developer Mode session may have expired \u2014 open the Developer Mode app and press Extend."
    },
    ar: {
      next: "\u0627\u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0642\u0627\u062F\u0645\u0629",
      fajr: "\u0627\u0644\u0641\u062C\u0631",
      sunrise: "\u0627\u0644\u0634\u0631\u0648\u0642",
      dhuhr: "\u0627\u0644\u0638\u0647\u0631",
      asr: "\u0627\u0644\u0639\u0635\u0631",
      maghrib: "\u0627\u0644\u0645\u063A\u0631\u0628",
      isha: "\u0627\u0644\u0639\u0634\u0627\u0621",
      hadith_title: "\u062D\u062F\u064A\u062B \u0627\u0644\u064A\u0648\u0645",
      hadith_none: "\u0644\u0645 \u064A\u062A\u0645 \u062A\u062D\u0645\u064A\u0644 \u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u0623\u062D\u0627\u062F\u064A\u062B \u0628\u0639\u062F.",
      hint_settings: "\u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A",
      hint_lang: "\u0627\u0644\u0644\u063A\u0629",
      hint_hadith: "\u0625\u062E\u0641\u0627\u0621 \u0627\u0644\u062D\u062F\u064A\u062B",
      hint_browse: "\u062A\u0635\u0641\u062D \u0627\u0644\u0623\u062D\u0627\u062F\u064A\u062B",
      settings_title: "\u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A",
      settings_hint: "\u25B2 \u25BC \u0627\u062E\u062A\u064A\u0627\u0631  \xB7  \u25C0 \u25B6 \u062A\u063A\u064A\u064A\u0631  \xB7  \u0631\u062C\u0648\u0639 \u0644\u0644\u0625\u063A\u0644\u0627\u0642",
      s_lang: "\u0627\u0644\u0644\u063A\u0629",
      s_city: "\u0627\u0644\u0645\u062F\u064A\u0646\u0629",
      s_method: "\u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u062D\u0633\u0627\u0628",
      s_asr: "\u0645\u0630\u0647\u0628 \u0627\u0644\u0639\u0635\u0631",
      s_highlat: "\u0642\u0627\u0639\u062F\u0629 \u062E\u0637\u0648\u0637 \u0627\u0644\u0639\u0631\u0636 \u0627\u0644\u0639\u0644\u064A\u0627",
      off_fajr: "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0641\u062C\u0631",
      off_dhuhr: "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0638\u0647\u0631",
      off_asr: "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0639\u0635\u0631",
      off_maghrib: "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0645\u063A\u0631\u0628",
      off_isha: "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0639\u0634\u0627\u0621",
      s_hijri: "\u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0647\u062C\u0631\u064A",
      days: "\u064A\u0648\u0645",
      s_clock: "\u0646\u0638\u0627\u0645 \u0627\u0644\u0633\u0627\u0639\u0629",
      s_hadith: "\u0639\u0631\u0636 \u0627\u0644\u062D\u062F\u064A\u062B",
      s_hadith_rotate: "\u062A\u0628\u062F\u064A\u0644 \u0627\u0644\u062D\u062F\u064A\u062B",
      s_dim: "\u062A\u0639\u062A\u064A\u0645 \u0639\u0646\u062F \u0627\u0644\u062E\u0645\u0648\u0644 \u0628\u0639\u062F",
      s_dim_level: "\u0642\u0648\u0629 \u0627\u0644\u062A\u0639\u062A\u064A\u0645",
      s_shift: "\u0625\u0632\u0627\u062D\u0629 \u0627\u0644\u0628\u0643\u0633\u0644",
      never: "\u0623\u0628\u062F\u064B\u0627",
      on: "\u0645\u0641\u0639\u0651\u0644",
      off: "\u0645\u0639\u0637\u0651\u0644",
      asr_standard: "\u0627\u0644\u062C\u0645\u0647\u0648\u0631",
      asr_hanafi: "\u0627\u0644\u062D\u0646\u0641\u064A",
      hl_angle: "\u062D\u0633\u0628 \u0627\u0644\u0632\u0627\u0648\u064A\u0629",
      hl_midnight: "\u0645\u0646\u062A\u0635\u0641 \u0627\u0644\u0644\u064A\u0644",
      hl_seventh: "\u0633\u064F\u0628\u0639 \u0627\u0644\u0644\u064A\u0644",
      hl_none: "\u0628\u062F\u0648\u0646",
      hm_both: "\u0639\u0631\u0628\u064A + \u0625\u0646\u062C\u0644\u064A\u0632\u064A",
      hm_ar: "\u0639\u0631\u0628\u064A \u0641\u0642\u0637",
      hm_en: "\u0625\u0646\u062C\u0644\u064A\u0632\u064A \u0641\u0642\u0637",
      hm_off: "\u0645\u062E\u0641\u064A",
      hr_prayer: "\u0628\u0639\u062F \u0643\u0644 \u0635\u0644\u0627\u0629",
      hr_daily: "\u064A\u0648\u0645\u064A\u064B\u0627",
      hr_hourly: "\u0643\u0644 \u0633\u0627\u0639\u0629",
      verse_title: "\u0622\u064A\u0629 \u0627\u0644\u064A\u0648\u0645",
      s_verse: "\u0622\u064A\u0629 \u0627\u0644\u064A\u0648\u0645",
      s_night: "\u0634\u0631\u064A\u0637 \u0623\u0648\u0642\u0627\u062A \u0627\u0644\u0644\u064A\u0644",
      night_mid: "\u0645\u0646\u062A\u0635\u0641 \u0627\u0644\u0644\u064A\u0644 \u0627\u0644\u0634\u0631\u0639\u064A",
      night_last: "\u0628\u062F\u0627\u064A\u0629 \u0627\u0644\u062B\u0644\u062B \u0627\u0644\u0623\u062E\u064A\u0631",
      night_first: "\u0646\u0647\u0627\u064A\u0629 \u0627\u0644\u062B\u0644\u062B \u0627\u0644\u0623\u0648\u0644",
      grade: "\u0627\u0644\u062F\u0631\u062C\u0629",
      tomorrow: "\u063A\u062F\u064B\u0627",
      until: "\u0627\u0644\u0648\u0642\u062A \u0627\u0644\u0645\u062A\u0628\u0642\u064A \u0644\u0644\u0623\u0630\u0627\u0646",
      hours: "\u0633\u0627\u0639\u0627\u062A",
      minutes: "\u062F\u0642\u0627\u0626\u0642",
      seconds: "\u062B\u0648\u0627\u0646\u064D",
      in_: "\u0628\u0639\u062F",
      sq_duaa_volume: "\u0635\u0648\u062A \u0627\u0644\u062F\u0639\u0627\u0621",
      s_quiet: "\u0633\u0627\u0639\u0627\u062A \u0627\u0644\u0647\u062F\u0648\u0621",
      s_quiet_start: "\u0627\u0644\u0647\u062F\u0648\u0621 \u0645\u0646",
      s_quiet_end: "\u0627\u0644\u0647\u062F\u0648\u0621 \u062D\u062A\u0649",
      s_quiet_dim: "\u062A\u0639\u062A\u064A\u0645 \u0633\u0627\u0639\u0627\u062A \u0627\u0644\u0647\u062F\u0648\u0621",
      verse_none: "\u0644\u0645 \u064A\u062A\u0645 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0622\u064A\u0627\u062A \u0628\u0639\u062F",
      s_quran: "\u0627\u0644\u0642\u0631\u0622\u0646 \u2014 \u0642\u0631\u0627\u0621\u0629 \u0648\u0627\u0633\u062a\u0645\u0627\u0639",
      s_download_lib: "\u062A\u0646\u0632\u064A\u0644 \u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u062D\u062F\u064A\u062B \u0648\u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0622\u0646",
      lib_downloading: "\u062C\u0627\u0631\u064D \u062A\u0646\u0632\u064A\u0644 \u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u062D\u062F\u064A\u062B \u0648\u0627\u0644\u0642\u0631\u0622\u0646\u2026",
      lib_done: "\u0627\u0644\u0645\u0643\u062A\u0628\u0629 \u062C\u0627\u0647\u0632\u0629",
      lib_failed: "\u0641\u0634\u0644 \u062A\u0646\u0632\u064A\u0644 \u0627\u0644\u0645\u0643\u062A\u0628\u0629",
      verses: "\u0622\u064A\u0629",
      s_keepalive: "\u0645\u0646\u0639 \u0634\u0627\u0634\u0629 \u0627\u0644\u062A\u0648\u0642\u0641 (\u0635\u0648\u062A \u0635\u0627\u0645\u062A)",
      s_chime: "\u0627\u0644\u0646\u063A\u0645\u0629",
      s_chime_every: "\u0627\u0644\u0646\u063A\u0645\u0629 \u0643\u0644",
      s_chime_vol: "\u0635\u0648\u062A \u0627\u0644\u0646\u063A\u0645\u0629",
      hint_sim: "\u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0622\u0646",
      sim_title: "\u0645\u062D\u0627\u0643\u0627\u0629 \u2014 \u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0622\u0646",
      sim_hint: "\u25B2 \u25BC \u0627\u062E\u062A\u064A\u0627\u0631  \xB7  OK \u062A\u0634\u063A\u064A\u0644  \xB7  \u0631\u062C\u0648\u0639 \u0644\u0644\u0625\u063A\u0644\u0627\u0642",
      seq_hint: "\u0631\u062C\u0648\u0639 = \u0625\u064A\u0642\u0627\u0641",
      seq_countdown: "\u064A\u0628\u062F\u0623 \u0627\u0644\u0623\u0630\u0627\u0646 \u0628\u0639\u062F",
      seq_adhan: "\u0627\u0644\u0623\u0630\u0627\u0646",
      seq_duaa: "\u062F\u0639\u0627\u0621 \u0628\u0639\u062F \u0627\u0644\u0623\u0630\u0627\u0646",
      seq_wait: "\u0627\u0646\u062A\u0638\u0627\u0631",
      seq_extra: "\u062A\u0630\u0643\u064A\u0631",
      sim_full: "\u0627\u0644\u062A\u0633\u0644\u0633\u0644 \u0627\u0644\u0643\u0627\u0645\u0644 (\u0645\u0639 \u0639\u062F\u0651 30 \u062B)",
      sim_adhan_only: "\u0627\u0644\u0623\u0630\u0627\u0646 \u0641\u0642\u0637",
      sim_duaa_only: "\u0627\u0644\u062F\u0639\u0627\u0621 \u0641\u0642\u0637",
      sq_enabled: "\u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u0623\u0630\u0627\u0646",
      sq_volume: "\u0627\u0644\u0635\u0648\u062A",
      sq_tv_volume: "\u0635\u0648\u062A \u0627\u0644\u062A\u0644\u0641\u0627\u0632 (Pi)",
      sq_duaa: "\u062F\u0639\u0627\u0621 \u0628\u0639\u062F \u0627\u0644\u0623\u0630\u0627\u0646",
      sq_delay: "\u062A\u0623\u062E\u064A\u0631 \u0642\u0628\u0644 \u0627\u0644\u062F\u0639\u0627\u0621",
      sq_return: "\u0627\u0644\u0639\u0648\u062F\u0629 \u0644\u0644\u0648\u062D\u0629",
      sec: "\u062B",
      sched_on: "\u0627\u0644\u0623\u0630\u0627\u0646 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A",
      fired_at: "\u062A\u0645 \u0627\u0644\u062A\u0634\u063A\u064A\u0644",
      devmode_warn: "\u0642\u062F \u062A\u0643\u0648\u0646 \u062C\u0644\u0633\u0629 \u0648\u0636\u0639 \u0627\u0644\u0645\u0637\u0648\u0651\u0631 \u0627\u0646\u062A\u0647\u062A \u2014 \u0627\u0641\u062A\u062D \u062A\u0637\u0628\u064A\u0642 Developer Mode \u0648\u0627\u0636\u063A\u0637 Extend."
    }
  };
  function makeT(lang) {
    return function (key) {
      return STR[lang] && STR[lang][key] || STR.en[key] || key;
    };
  }
  var PRAYER_AR = {
    fajr: "\u0627\u0644\u0641\u062C\u0631",
    sunrise: "\u0627\u0644\u0634\u0631\u0648\u0642",
    dhuhr: "\u0627\u0644\u0638\u0647\u0631",
    asr: "\u0627\u0644\u0639\u0635\u0631",
    maghrib: "\u0627\u0644\u0645\u063A\u0631\u0628",
    isha: "\u0627\u0644\u0639\u0634\u0627\u0621"
  };

  // js/hijri.js
  var MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var MONTHS_AR = ["\u064A\u0646\u0627\u064A\u0631", "\u0641\u0628\u0631\u0627\u064A\u0631", "\u0645\u0627\u0631\u0633", "\u0623\u0628\u0631\u064A\u0644", "\u0645\u0627\u064A\u0648", "\u064A\u0648\u0646\u064A\u0648", "\u064A\u0648\u0644\u064A\u0648", "\u0623\u063A\u0633\u0637\u0633", "\u0633\u0628\u062A\u0645\u0628\u0631", "\u0623\u0643\u062A\u0648\u0628\u0631", "\u0646\u0648\u0641\u0645\u0628\u0631", "\u062F\u064A\u0633\u0645\u0628\u0631"];
  var DAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var DAYS_AR = ["\u0627\u0644\u0623\u062D\u062F", "\u0627\u0644\u0625\u062B\u0646\u064A\u0646", "\u0627\u0644\u062B\u0644\u0627\u062B\u0627\u0621", "\u0627\u0644\u0623\u0631\u0628\u0639\u0627\u0621", "\u0627\u0644\u062E\u0645\u064A\u0633", "\u0627\u0644\u062C\u0645\u0639\u0629", "\u0627\u0644\u0633\u0628\u062A"];
  var HIJRI_EN = ["Muharram", "Safar", "Rabi' al-Awwal", "Rabi' al-Thani", "Jumada al-Awwal", "Jumada al-Thani", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qa'dah", "Dhu al-Hijjah"];
  var HIJRI_AR = ["\u0645\u062D\u0631\u0645", "\u0635\u0641\u0631", "\u0631\u0628\u064A\u0639 \u0627\u0644\u0623\u0648\u0644", "\u0631\u0628\u064A\u0639 \u0627\u0644\u0622\u062E\u0631", "\u062C\u0645\u0627\u062F\u0649 \u0627\u0644\u0623\u0648\u0644\u0649", "\u062C\u0645\u0627\u062F\u0649 \u0627\u0644\u0622\u062E\u0631\u0629", "\u0631\u062C\u0628", "\u0634\u0639\u0628\u0627\u0646", "\u0631\u0645\u0636\u0627\u0646", "\u0634\u0648\u0627\u0644", "\u0630\u0648 \u0627\u0644\u0642\u0639\u062F\u0629", "\u0630\u0648 \u0627\u0644\u062D\u062C\u0629"];
  function gregToHijri(gy, gm, gd) {
    var jd = Math.floor(1461 * (gy + 4800 + Math.floor((gm - 14) / 12)) / 4) + Math.floor(367 * (gm - 2 - 12 * Math.floor((gm - 14) / 12)) / 12) - Math.floor(3 * Math.floor((gy + 4900 + Math.floor((gm - 14) / 12)) / 100) / 4) + gd - 32075;
    var l = jd - 1948440 + 10632;
    var n = Math.floor((l - 1) / 10631);
    l = l - 10631 * n + 354;
    var j = Math.floor((10985 - l) / 5316) * Math.floor(50 * l / 17719) + Math.floor(l / 5670) * Math.floor(43 * l / 15238);
    l = l - Math.floor((30 - j) / 15) * Math.floor(17719 * j / 50) - Math.floor(j / 16) * Math.floor(15238 * j / 43) + 29;
    var m = Math.floor(24 * l / 709);
    var d = l - Math.floor(709 * m / 24);
    var y = 30 * n + j - 30;
    return {
      y: y,
      m: m,
      d: d
    };
  }
  function hijriString(date, lang, offsetDays, timeZone) {
    var dt = new Date(date.getTime() + (offsetDays || 0) * 864e5);
    var h = gregToHijri(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    var names = lang === "ar" ? HIJRI_AR : HIJRI_EN;
    var mn = names[(h.m - 1 + 12) % 12] || "";
    return lang === "ar" ? h.d + " " + mn + " " + h.y + " \u0647\u0640" : h.d + " " + mn + " " + h.y;
  }
  function gregorianString(date, lang, timeZone) {
    var months = lang === "ar" ? MONTHS_AR : MONTHS_EN;
    var days = lang === "ar" ? DAYS_AR : DAYS_EN;
    return days[date.getDay()] + ", " + date.getDate() + " " + months[date.getMonth()] + " " + date.getFullYear();
  }

  // js/import-core.js
  var HBASE = "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions";
  var QBASE = "https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1";
  var COLLECTIONS = {
    bukhari: {
      name: "Sahih al-Bukhari",
      ar: "ara-bukhari",
      en: "eng-bukhari"
    },
    muslim: {
      name: "Sahih Muslim",
      ar: "ara-muslim",
      en: "eng-muslim"
    }
  };
  var MATN_MAX = 520;
  var MATN_MIN = 40;
  var VERSE_MAX = 340;
  function getJSON(_0) {
    return __async(this, arguments, function (url) {
      var fetchFn = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : fetch;
      return /*#__PURE__*/_regenerator().m(function _callee() {
        var r;
        return _regenerator().w(function (_context) {
          while (1) switch (_context.n) {
            case 0:
              _context.n = 1;
              return fetchFn(url);
            case 1:
              r = _context.v;
              if (r.ok) {
                _context.n = 2;
                break;
              }
              throw new Error("".concat(r.status, " ").concat(url));
            case 2:
              return _context.a(2, r.json());
          }
        }, _callee);
      })();
    });
  }
  var clean = function clean(s) {
    return String(s).replace(/[‎‏‪-‮]/g, "").replace(/\s+/g, " ").trim();
  };
  function narratorOf(text) {
    var m = text.match(/^\s*((?:It was |It is )?narrated(?: that| from| on the authority of)?[^:]{0,120}|[^:]{0,80} (?:reported|narrated)[^:]{0,80}):\s*/i);
    return m ? m[1].replace(/^(It was |It is )?narrated (that |from |on the authority of )?/i, "").trim() : "";
  }
  function stripIsnad(text) {
    var i = text.lastIndexOf("\u0635\u0644\u0649 \u0627\u0644\u0644\u0647 \u0639\u0644\u064A\u0647 \u0648\u0633\u0644\u0645");
    if (i < 0) return text;
    var head = text.slice(0, i);
    var starts = ["\u0633\u064E\u0645\u0650\u0639\u0652\u062A\u064F", "\u0642\u064E\u0627\u0644\u064E \u0631\u064E\u0633\u064F\u0648\u0644\u064F", "\u0623\u064E\u0646\u064E\u0651 \u0631\u064E\u0633\u064F\u0648\u0644\u064E", "\u0623\u064E\u0646\u064E\u0651 \u0627\u0644\u0646\u064E\u0651\u0628\u0650\u064A\u064E\u0651", "\u0639\u064E\u0646\u0650 \u0627\u0644\u0646\u064E\u0651\u0628\u0650\u064A\u0650\u0651", "\u0639\u064E\u0646\u0652 \u0631\u064E\u0633\u064F\u0648\u0644\u0650", "\u0642\u064E\u0627\u0644\u064E \u0627\u0644\u0646\u064E\u0651\u0628\u0650\u064A\u064F\u0651", "\u0643\u064E\u0627\u0646\u064E \u0631\u064E\u0633\u064F\u0648\u0644\u064F", "\u0643\u064E\u0627\u0646\u064E \u0627\u0644\u0646\u064E\u0651\u0628\u0650\u064A\u064F\u0651", "\u0642\u064E\u0627\u0644\u064E \u0642\u064E\u0627\u0644\u064E", "\u064A\u064E\u0642\u064F\u0648\u0644\u064F"];
    var best = -1;
    for (var _i4 = 0, _starts = starts; _i4 < _starts.length; _i4++) {
      var st = _starts[_i4];
      var k = head.lastIndexOf(st);
      if (k > best) best = k;
    }
    if (best < 0) return text;
    var pre = head.slice(0, best);
    var m = pre.match(/(عَنْ [^،]{3,40}(?: رضى الله عنه| رضى الله عنها)?[،,]?\s*(?:قَالَ|قَالَتْ)?\s*)$/);
    return (m ? m[1] : "") + text.slice(best);
  }
  function shuffle(arr, seed) {
    for (var i = arr.length - 1; i > 0; i--) {
      seed = seed * 48271 % 2147483647;
      var j = seed % (i + 1);
      var _ref = [arr[j], arr[i]];
      arr[i] = _ref[0];
      arr[j] = _ref[1];
    }
    return arr;
  }
  function buildHadith() {
    return __async(this, arguments, function () {
      var log2 = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : function () {};
      var fetchFn = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : fetch;
      return /*#__PURE__*/_regenerator().m(function _callee2() {
        var items2, _i5, _Object$keys3, key, c, _yield$Promise$all, _yield$Promise$all2, ar, en, arMap, kept, skipped, _iterator4, _step4, h, a, grades, am, en2, L, _t;
        return _regenerator().w(function (_context2) {
          while (1) switch (_context2.p = _context2.n) {
            case 0:
              items2 = [];
              _i5 = 0, _Object$keys3 = Object.keys(COLLECTIONS);
            case 1:
              if (!(_i5 < _Object$keys3.length)) {
                _context2.n = 15;
                break;
              }
              key = _Object$keys3[_i5];
              c = COLLECTIONS[key];
              log2("Downloading ".concat(c.name, " \u2026"));
              _context2.n = 2;
              return Promise.all([getJSON("".concat(HBASE, "/").concat(c.ar, ".json"), fetchFn), getJSON("".concat(HBASE, "/").concat(c.en, ".json"), fetchFn)]);
            case 2:
              _yield$Promise$all = _context2.v;
              _yield$Promise$all2 = _slicedToArray(_yield$Promise$all, 2);
              ar = _yield$Promise$all2[0];
              en = _yield$Promise$all2[1];
              arMap = new Map(ar.hadiths.map(function (h) {
                return [h.hadithnumber, h.text];
              }));
              kept = 0, skipped = 0;
              _iterator4 = _createForOfIteratorHelper(en.hadiths);
              _context2.p = 3;
              _iterator4.s();
            case 4:
              if ((_step4 = _iterator4.n()).done) {
                _context2.n = 10;
                break;
              }
              h = _step4.value;
              a = arMap.get(h.hadithnumber);
              if (!(!a || !h.text)) {
                _context2.n = 5;
                break;
              }
              return _context2.a(3, 9);
            case 5:
              grades = (h.grades || []).map(function (g) {
                return String(g.grade || "");
              });
              if (!(grades.length && !grades.some(function (g) {
                return /sahih|صحيح/i.test(g);
              }))) {
                _context2.n = 6;
                break;
              }
              skipped++;
              return _context2.a(3, 9);
            case 6:
              am = stripIsnad(a), en2 = h.text;
              if (/صلى الله عليه وسلم/.test(a)) {
                _context2.n = 7;
                break;
              }
              skipped++;
              return _context2.a(3, 9);
            case 7:
              L = am.length + en2.length;
              if (!(L > MATN_MAX || L < MATN_MIN)) {
                _context2.n = 8;
                break;
              }
              skipped++;
              return _context2.a(3, 9);
            case 8:
              items2.push({
                collection: c.name,
                number: h.hadithnumber,
                narrator: narratorOf(en2),
                arabic: clean(am),
                english: clean(en2),
                grade: "Sahih"
              });
              kept++;
            case 9:
              _context2.n = 4;
              break;
            case 10:
              _context2.n = 12;
              break;
            case 11:
              _context2.p = 11;
              _t = _context2.v;
              _iterator4.e(_t);
            case 12:
              _context2.p = 12;
              _iterator4.f();
              return _context2.f(12);
            case 13:
              log2("  ".concat(kept, " short authentic Hadith kept, ").concat(skipped, " skipped"));
            case 14:
              _i5++;
              _context2.n = 1;
              break;
            case 15:
              shuffle(items2, 1448);
              return _context2.a(2, {
                source: "fawazahmed0/hadith-api (CC0): ara/eng-bukhari, ara/eng-muslim",
                generated: (/* @__PURE__ */new Date()).toISOString(),
                items: items2
              });
          }
        }, _callee2, null, [[3, 11, 12, 13]]);
      })();
    });
  }
  function buildQuranAlQuranCloud(log2, fetchFn) {
    return __async(this, null, /*#__PURE__*/_regenerator().m(function _callee3() {
      var _yield$Promise$all3, _yield$Promise$all4, a, e, vs, enMap, _iterator5, _step5, su, _iterator7, _step7, ay, _iterator6, _step6, _su, _iterator8, _step8, _ay, en, _t2, _t3;
      return _regenerator().w(function (_context3) {
        while (1) switch (_context3.p = _context3.n) {
          case 0:
            log2("Trying alquran.cloud \u2026");
            _context3.n = 1;
            return Promise.all([getJSON("https://api.alquran.cloud/v1/quran/quran-uthmani", fetchFn), getJSON("https://api.alquran.cloud/v1/quran/en.sahih", fetchFn)]);
          case 1:
            _yield$Promise$all3 = _context3.v;
            _yield$Promise$all4 = _slicedToArray(_yield$Promise$all3, 2);
            a = _yield$Promise$all4[0];
            e = _yield$Promise$all4[1];
            vs = [];
            enMap = /* @__PURE__ */new Map();
            _iterator5 = _createForOfIteratorHelper(e.data.surahs);
            try {
              for (_iterator5.s(); !(_step5 = _iterator5.n()).done;) {
                su = _step5.value;
                _iterator7 = _createForOfIteratorHelper(su.ayahs);
                try {
                  for (_iterator7.s(); !(_step7 = _iterator7.n()).done;) {
                    ay = _step7.value;
                    enMap.set(su.number + ":" + ay.numberInSurah, ay.text);
                  }
                } catch (err) {
                  _iterator7.e(err);
                } finally {
                  _iterator7.f();
                }
              }
            } catch (err) {
              _iterator5.e(err);
            } finally {
              _iterator5.f();
            }
            _iterator6 = _createForOfIteratorHelper(a.data.surahs);
            _context3.p = 2;
            _iterator6.s();
          case 3:
            if ((_step6 = _iterator6.n()).done) {
              _context3.n = 13;
              break;
            }
            _su = _step6.value;
            _iterator8 = _createForOfIteratorHelper(_su.ayahs);
            _context3.p = 4;
            _iterator8.s();
          case 5:
            if ((_step8 = _iterator8.n()).done) {
              _context3.n = 9;
              break;
            }
            _ay = _step8.value;
            en = enMap.get(_su.number + ":" + _ay.numberInSurah);
            if (en) {
              _context3.n = 6;
              break;
            }
            return _context3.a(3, 8);
          case 6:
            if (!(_ay.text.length + en.length > VERSE_MAX || _ay.text.length < 25)) {
              _context3.n = 7;
              break;
            }
            return _context3.a(3, 8);
          case 7:
            vs.push({
              surah: _su.number,
              surahAr: _su.name,
              surahEn: _su.englishName,
              ayah: _ay.numberInSurah,
              arabic: clean(_ay.text),
              english: clean(en)
            });
          case 8:
            _context3.n = 5;
            break;
          case 9:
            _context3.n = 11;
            break;
          case 10:
            _context3.p = 10;
            _t2 = _context3.v;
            _iterator8.e(_t2);
          case 11:
            _context3.p = 11;
            _iterator8.f();
            return _context3.f(11);
          case 12:
            _context3.n = 3;
            break;
          case 13:
            _context3.n = 15;
            break;
          case 14:
            _context3.p = 14;
            _t3 = _context3.v;
            _iterator6.e(_t3);
          case 15:
            _context3.p = 15;
            _iterator6.f();
            return _context3.f(15);
          case 16:
            shuffle(vs, 786);
            log2("  ".concat(vs.length, " short verses from alquran.cloud"));
            return _context3.a(2, {
              source: "api.alquran.cloud: quran-uthmani + en.sahih",
              generated: (/* @__PURE__ */new Date()).toISOString(),
              items: vs
            });
        }
      }, _callee3, null, [[4, 10, 11, 12], [2, 14, 15, 16]]);
    }));
  }
  function buildQuran() {
    return __async(this, arguments, function () {
      var log2 = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : function () {};
      var fetchFn = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : fetch;
      return /*#__PURE__*/_regenerator().m(function _callee4() {
        var _t4;
        return _regenerator().w(function (_context4) {
          while (1) switch (_context4.p = _context4.n) {
            case 0:
              _context4.p = 0;
              _context4.n = 1;
              return buildQuranPrimary(log2, fetchFn);
            case 1:
              return _context4.a(2, _context4.v);
            case 2:
              _context4.p = 2;
              _t4 = _context4.v;
              log2("Primary Quran source failed: " + (_t4.message || _t4));
              _context4.n = 3;
              return buildQuranAlQuranCloud(log2, fetchFn);
            case 3:
              return _context4.a(2, _context4.v);
          }
        }, _callee4, null, [[0, 2]]);
      })();
    });
  }
  function buildQuranPrimary(log2, fetchFn) {
    return __async(this, null, /*#__PURE__*/_regenerator().m(function _callee5() {
      var _a, eds, keys, pick, arEd, enEd, _yield$Promise$all5, _yield$Promise$all6, qa, qe, info, arr, A, E, ch, vn, tx, names, _iterator9, _step9, c, arMapQ, vs, _iterator0, _step0, v, a, e, nm, _t5;
      return _regenerator().w(function (_context5) {
        while (1) switch (_context5.p = _context5.n) {
          case 0:
            log2("Downloading Quran editions list \u2026");
            _context5.n = 1;
            return getJSON("".concat(QBASE, "/editions.json"), fetchFn);
          case 1:
            eds = _context5.v;
            keys = Object.keys(eds);
            pick = function pick() {
              for (var _len = arguments.length, preds = new Array(_len), _key = 0; _key < _len; _key++) {
                preds[_key] = arguments[_key];
              }
              for (var _i6 = 0, _preds = preds; _i6 < _preds.length; _i6++) {
                var pr = _preds[_i6];
                var k = keys.find(pr);
                if (k) return k;
              }
            };
            arEd = pick(function (k) {
              return k === "ara-quranuthmani";
            }, function (k) {
              return /^ara-quranuthmani/.test(k);
            }, function (k) {
              return /^ara-quran(?!.*-la)/.test(k);
            }, function (k) {
              return /^ara-(?!.*-la)/.test(k);
            });
            enEd = pick(function (k) {
              return k === "eng-ummmuhammad";
            }, function (k) {
              return /^eng-(sahih|saheeh)/.test(k);
            }, function (k) {
              return /^eng-(pickthall|yusufali|abdelhaleem)/.test(k);
            }, function (k) {
              return /^eng-/.test(k);
            });
            log2("  editions: ".concat(arEd, " + ").concat(enEd, " (of ").concat(keys.length, ")"));
            if (!(!arEd || !enEd)) {
              _context5.n = 2;
              break;
            }
            throw new Error("No Arabic/English Quran edition found. ara-* keys: " + keys.filter(function (k) {
              return k.startsWith("ara-");
            }).slice(0, 20).join(", "));
          case 2:
            _context5.n = 3;
            return Promise.all([getJSON("".concat(QBASE, "/editions/").concat(arEd, ".json"), fetchFn), getJSON("".concat(QBASE, "/editions/").concat(enEd, ".json"), fetchFn), getJSON("".concat(QBASE, "/info.json"), fetchFn).catch(function () {
              return {};
            })]);
          case 3:
            _yield$Promise$all5 = _context5.v;
            _yield$Promise$all6 = _slicedToArray(_yield$Promise$all5, 3);
            qa = _yield$Promise$all6[0];
            qe = _yield$Promise$all6[1];
            info = _yield$Promise$all6[2];
            arr = function arr(o) {
              return o.quran || o.verses || o.ayahs || (Array.isArray(o) ? o : null);
            };
            A = arr(qa), E = arr(qe);
            if (!(!A || !E)) {
              _context5.n = 4;
              break;
            }
            throw new Error("Unexpected Quran JSON shape: " + Object.keys(qa).join(",") + " / " + Object.keys(qe).join(","));
          case 4:
            ch = function ch(v) {
              var _a2, _b;
              return (_b = (_a2 = v.chapter) != null ? _a2 : v.surah) != null ? _b : v.sura;
            }, vn = function vn(v) {
              var _a2, _b;
              return (_b = (_a2 = v.verse) != null ? _a2 : v.ayah) != null ? _b : v.aya;
            }, tx = function tx(v) {
              var _a2, _b;
              return (_b = (_a2 = v.text) != null ? _a2 : v.arabic) != null ? _b : v.translation;
            };
            log2("  ".concat(A.length, " Arabic verses, ").concat(E.length, " English verses"));
            names = {};
            _iterator9 = _createForOfIteratorHelper(info.chapters || []);
            try {
              for (_iterator9.s(); !(_step9 = _iterator9.n()).done;) {
                c = _step9.value;
                names[(_a = c.chapter) != null ? _a : c.number] = {
                  ar: c.arabicname || c.name || "",
                  en: c.englishname || c.name || ""
                };
              }
            } catch (err) {
              _iterator9.e(err);
            } finally {
              _iterator9.f();
            }
            arMapQ = new Map(A.map(function (v) {
              return [ch(v) + ":" + vn(v), tx(v)];
            }));
            vs = [];
            _iterator0 = _createForOfIteratorHelper(E);
            _context5.p = 5;
            _iterator0.s();
          case 6:
            if ((_step0 = _iterator0.n()).done) {
              _context5.n = 10;
              break;
            }
            v = _step0.value;
            a = arMapQ.get(ch(v) + ":" + vn(v)), e = tx(v);
            if (!(!a || !e)) {
              _context5.n = 7;
              break;
            }
            return _context5.a(3, 9);
          case 7:
            if (!(String(a).length + String(e).length > VERSE_MAX || String(a).length < 25)) {
              _context5.n = 8;
              break;
            }
            return _context5.a(3, 9);
          case 8:
            nm = names[ch(v)] || {
              ar: "",
              en: ""
            };
            vs.push({
              surah: ch(v),
              surahAr: nm.ar,
              surahEn: nm.en,
              ayah: vn(v),
              arabic: clean(a),
              english: clean(e)
            });
          case 9:
            _context5.n = 6;
            break;
          case 10:
            _context5.n = 12;
            break;
          case 11:
            _context5.p = 11;
            _t5 = _context5.v;
            _iterator0.e(_t5);
          case 12:
            _context5.p = 12;
            _iterator0.f();
            return _context5.f(12);
          case 13:
            shuffle(vs, 786);
            if (!names[1]) log2("  (Surah names not found in info.json; number only.)");
            return _context5.a(2, {
              source: "fawazahmed0/quran-api (CC0): ".concat(arEd, " + ").concat(enEd),
              generated: (/* @__PURE__ */new Date()).toISOString(),
              items: vs
            });
        }
      }, _callee5, null, [[5, 11, 12, 13]]);
    }));
  }

  // js/hadith-store.js
  var items = [];
  var verses = [];
  var meta = {
    source: "",
    generated: ""
  };
  var H_KEY = "prayertv.lib.hadith.v1";
  var Q_KEY = "prayertv.lib.quran.v1";
  function readBundled(file) {
    return __async(this, null, /*#__PURE__*/_regenerator().m(function _callee6() {
      var r, j, _t6;
      return _regenerator().w(function (_context6) {
        while (1) switch (_context6.p = _context6.n) {
          case 0:
            _context6.p = 0;
            _context6.n = 1;
            return fetch(file, {
              cache: "no-store"
            });
          case 1:
            r = _context6.v;
            if (r.ok) {
              _context6.n = 2;
              break;
            }
            return _context6.a(2, null);
          case 2:
            _context6.n = 3;
            return r.json();
          case 3:
            j = _context6.v;
            return _context6.a(2, (j.items || []).length ? j : null);
          case 4:
            _context6.p = 4;
            _t6 = _context6.v;
            return _context6.a(2, null);
        }
      }, _callee6, null, [[0, 4]]);
    }));
  }
  function idb() {
    return new Promise(function (res, rej) {
      try {
        var r = indexedDB.open("prayertv", 1);
        r.onupgradeneeded = function () {
          return r.result.createObjectStore("lib");
        };
        r.onsuccess = function () {
          return res(r.result);
        };
        r.onerror = function () {
          return rej(r.error);
        };
      } catch (e) {
        rej(e);
      }
    });
  }
  function readCache(key) {
    return __async(this, null, /*#__PURE__*/_regenerator().m(function _callee7() {
      var db, j, _j, _t7, _t8;
      return _regenerator().w(function (_context7) {
        while (1) switch (_context7.p = _context7.n) {
          case 0:
            _context7.p = 0;
            _context7.n = 1;
            return idb();
          case 1:
            db = _context7.v;
            _context7.n = 2;
            return new Promise(function (res, rej) {
              var tx = db.transaction("lib", "readonly").objectStore("lib").get(key);
              tx.onsuccess = function () {
                return res(tx.result);
              };
              tx.onerror = function () {
                return rej(tx.error);
              };
            });
          case 2:
            j = _context7.v;
            if (!(j && j.items && j.items.length)) {
              _context7.n = 3;
              break;
            }
            return _context7.a(2, j);
          case 3:
            _context7.n = 5;
            break;
          case 4:
            _context7.p = 4;
            _t7 = _context7.v;
          case 5:
            _context7.p = 5;
            _j = JSON.parse(localStorage.getItem(key) || "null");
            return _context7.a(2, _j && _j.items && _j.items.length ? _j : null);
          case 6:
            _context7.p = 6;
            _t8 = _context7.v;
            return _context7.a(2, null);
        }
      }, _callee7, null, [[5, 6], [0, 4]]);
    }));
  }
  function writeCache(key, j) {
    return __async(this, null, /*#__PURE__*/_regenerator().m(function _callee8() {
      var _db, _t9, _t0;
      return _regenerator().w(function (_context8) {
        while (1) switch (_context8.p = _context8.n) {
          case 0:
            _context8.p = 0;
            _context8.n = 1;
            return idb();
          case 1:
            _db = _context8.v;
            _context8.n = 2;
            return new Promise(function (res, rej) {
              var tx = _db.transaction("lib", "readwrite");
              tx.objectStore("lib").put(j, key);
              tx.oncomplete = res;
              tx.onerror = function () {
                return rej(tx.error);
              };
            });
          case 2:
            return _context8.a(2, true);
          case 3:
            _context8.p = 3;
            _t9 = _context8.v;
            _context8.p = 4;
            localStorage.setItem(key, JSON.stringify(j));
            return _context8.a(2, true);
          case 5:
            _context8.p = 5;
            _t0 = _context8.v;
            return _context8.a(2, false);
        }
      }, _callee8, null, [[4, 5], [0, 3]]);
    }));
  }
  function loadHadith() {
    return __async(this, null, /*#__PURE__*/_regenerator().m(function _callee9() {
      var j, _t1;
      return _regenerator().w(function (_context9) {
        while (1) switch (_context9.n) {
          case 0:
            _context9.n = 1;
            return readBundled("data/hadith.json");
          case 1:
            _t1 = _context9.v;
            if (_t1) {
              _context9.n = 3;
              break;
            }
            _context9.n = 2;
            return readCache(H_KEY);
          case 2:
            _t1 = _context9.v;
          case 3:
            j = _t1;
            items = j ? j.items.filter(function (h) {
              return h.collection && h.number != null && (h.arabic || h.english);
            }) : [];
            meta = j ? {
              source: j.source || "",
              generated: j.generated || ""
            } : meta;
            return _context9.a(2, items.length);
        }
      }, _callee9);
    }));
  }
  function downloadLibraries() {
    var log2 = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : function () {};
    return __async(this, null, /*#__PURE__*/_regenerator().m(function _callee0() {
      var h, q;
      return _regenerator().w(function (_context0) {
        while (1) switch (_context0.n) {
          case 0:
            _context0.n = 1;
            return buildHadith(log2);
          case 1:
            h = _context0.v;
            _context0.n = 2;
            return writeCache(H_KEY, h);
          case 2:
            if (_context0.v) {
              _context0.n = 3;
              break;
            }
            throw new Error("Storage full while saving Hadith");
          case 3:
            items = h.items;
            _context0.n = 4;
            return buildQuran(log2);
          case 4:
            q = _context0.v;
            _context0.n = 5;
            return writeCache(Q_KEY, q);
          case 5:
            if (_context0.v) {
              _context0.n = 6;
              break;
            }
            throw new Error("Storage full while saving verses");
          case 6:
            verses = q.items;
            return _context0.a(2, {
              hadith: h.items.length,
              verses: q.items.length
            });
        }
      }, _callee0);
    }));
  }
  function librariesLoaded() {
    return items.length > 0 && verses.length > 0;
  }
  function hadithCount() {
    return items.length;
  }
  function indexFor(date, rotate, timeZone) {
    var prayersPassed = arguments.length > 3 && arguments[3] !== undefined ? arguments[3] : 0;
    if (!items.length) return -1;
    var dayNum = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
    var slot = rotate === "hourly" ? dayNum * 24 + date.getHours() : rotate === "daily" ? dayNum : dayNum * 5 + prayersPassed;
    return (slot % items.length + items.length) % items.length;
  }
  function hadithAt(i) {
    if (!items.length) return null;
    return items[(i % items.length + items.length) % items.length];
  }
  function loadVerses() {
    return __async(this, null, /*#__PURE__*/_regenerator().m(function _callee1() {
      var j, _t10;
      return _regenerator().w(function (_context1) {
        while (1) switch (_context1.n) {
          case 0:
            _context1.n = 1;
            return readBundled("data/quran.json");
          case 1:
            _t10 = _context1.v;
            if (_t10) {
              _context1.n = 3;
              break;
            }
            _context1.n = 2;
            return readCache(Q_KEY);
          case 2:
            _t10 = _context1.v;
          case 3:
            j = _t10;
            verses = j ? j.items : [];
            return _context1.a(2, verses.length);
        }
      }, _callee1);
    }));
  }
  function verseOfDay(date, timeZone) {
    if (!verses.length) return null;
    var dayNum = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
    return verses[(dayNum % verses.length + verses.length) % verses.length];
  }

  // js/oled-guard.js
  function startOledGuard(appEl, dimEl, getSettings) {
    var isQuiet2 = arguments.length > 3 && arguments[3] !== undefined ? arguments[3] : function () {
      return false;
    };
    var lastInput = Date.now();
    var shiftTimer = null;
    function shift() {
      var s = getSettings();
      if (!s.pixelShift) {
        appEl.style.transform = "";
        return;
      }
      var x = Math.round(Math.random() * 12 - 6),
        y = Math.round(Math.random() * 12 - 6);
      appEl.style.transform = "translate(".concat(x, "px, ").concat(y, "px)");
    }
    shiftTimer = setInterval(shift, 6e4);
    function tick2() {
      var s = getSettings();
      var idleMin = (Date.now() - lastInput) / 6e4;
      var level = isQuiet2() ? Math.max(s.idleDimLevel, s.quiet && s.quiet.dimLevel || 0.85) : s.idleDimLevel;
      dimEl.style.opacity = s.idleDimMinutes > 0 && idleMin >= s.idleDimMinutes ? String(level) : "0";
    }
    setInterval(tick2, 5e3);
    return {
      touch: function touch() {
        lastInput = Date.now();
        dimEl.style.opacity = "0";
      },
      stop: function stop() {
        clearInterval(shiftTimer);
      }
    };
  }

  // js/platform.js
  var KEYS = {
    OK: 13,
    BACK: 461,
    LEFT: 37,
    UP: 38,
    RIGHT: 39,
    DOWN: 40,
    RED: 403,
    GREEN: 404,
    YELLOW: 405,
    BLUE: 406
  };
  function lunaCall(uri) {
    var params = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : {};
    return new Promise(function (resolve, reject) {
      try {
        if (typeof WebOSServiceBridge === "undefined") return reject(new Error("no WebOSServiceBridge"));
        var b = new WebOSServiceBridge();
        b.onservicecallback = function (msg) {
          try {
            resolve(JSON.parse(msg));
          } catch (e) {
            resolve(msg);
          }
        };
        b.call(uri, JSON.stringify(params));
      } catch (e) {
        reject(e);
      }
    });
  }
  function onVisibility(cb) {
    document.addEventListener("visibilitychange", function () {
      return cb(!document.hidden);
    });
  }

  // js/sequencer.js
  var DEFAULT_SEQUENCE = {
    fajr: {
      enabled: true,
      volume: 0.6,
      adhan: "media/adhan-madina-fajr.mp3",
      duaa: "media/duaa-after-adhan.mp3",
      extras: [],
      delayBeforeDuaa: 0,
      delayBetweenExtras: 0,
      duaaVolume: 0.7,
      duaaEnabled: true,
      returnToDashboard: true
    },
    dhuhr: {
      enabled: true,
      volume: 0.9,
      adhan: "media/adhan-madina.mp3",
      duaa: "media/duaa-after-adhan.mp3",
      extras: [],
      delayBeforeDuaa: 0,
      delayBetweenExtras: 0,
      duaaVolume: 0.7,
      duaaEnabled: true,
      returnToDashboard: true
    },
    asr: {
      enabled: true,
      volume: 0.9,
      adhan: "media/adhan-madina.mp3",
      duaa: "media/duaa-after-adhan.mp3",
      extras: [],
      delayBeforeDuaa: 0,
      delayBetweenExtras: 0,
      duaaVolume: 0.7,
      duaaEnabled: true,
      returnToDashboard: true
    },
    maghrib: {
      enabled: true,
      volume: 0.9,
      adhan: "media/adhan-madina.mp3",
      duaa: "media/duaa-after-adhan.mp3",
      extras: [],
      delayBeforeDuaa: 0,
      delayBetweenExtras: 0,
      duaaVolume: 0.7,
      duaaEnabled: true,
      returnToDashboard: true
    },
    isha: {
      enabled: true,
      volume: 0.7,
      adhan: "media/adhan-madina.mp3",
      duaa: "media/duaa-after-adhan.mp3",
      extras: [],
      delayBeforeDuaa: 0,
      delayBetweenExtras: 0,
      duaaVolume: 0.7,
      duaaEnabled: true,
      returnToDashboard: true
    }
  };
  var isVideo = function isVideo(src) {
    return /\.(mp4|webm|mkv|mov)$/i.test(src);
  };
  var wait = function wait(ms) {
    return new Promise(function (r) {
      return setTimeout(r, ms);
    });
  };
  var Sequencer = /*#__PURE__*/function () {
    function Sequencer(overlayEl, onStatus) {
      _classCallCheck(this, Sequencer);
      this.overlay = overlayEl;
      this.onStatus = onStatus || function () {};
      this.running = false;
      this.cancelled = false;
      this.el = null;
    }
    return _createClass(Sequencer, [{
      key: "isRunning",
      value: function isRunning() {
        return this.running;
      }
      /** Play one clip to completion (resolves on ended/error/cancel). */
    }, {
      key: "_play",
      value: function _play(src, volume, label) {
        var _this = this;
        return new Promise(function (resolve) {
          if (_this.cancelled) return resolve();
          var vid = isVideo(src);
          var el = document.createElement(vid ? "video" : "audio");
          el.src = src;
          el.volume = Math.max(0, Math.min(1, volume));
          el.preload = "auto";
          if (vid) {
            el.className = "seq-video";
            el.playsInline = true;
          }
          var _done = function done() {
            el.removeEventListener("ended", _done);
            el.removeEventListener("error", _done);
            el.pause();
            el.remove();
            _this.el = null;
            resolve();
          };
          el.addEventListener("ended", _done);
          el.addEventListener("error", _done);
          _this.overlay.querySelector(".seq-stage").replaceChildren(el);
          _this.overlay.classList.toggle("video", vid);
          _this.onStatus(label);
          _this.el = el;
          try {
            if (window.__ptv) window.__ptv.post({
              phase: "seq-play",
              src: src,
              vid: vid,
              label: label
            });
          } catch (e) {}
          var p = el.play();
          if (p && p.catch) p.catch(function (e) {
            try {
              if (window.__ptv) window.__ptv.post({
                phase: "seq-play-FAIL",
                src: src,
                err: "" + (e && e.message || e)
              });
            } catch (_) {}
            _done();
          });
          el.addEventListener("playing", function () {
            try {
              if (window.__ptv) window.__ptv.post({
                phase: "seq-PLAYING",
                src: src
              });
            } catch (_) {}
          });
        });
      }
      /** Run the full sequence for one prayer. `cfg` is one entry of DEFAULT_SEQUENCE shape. */
      /** Mandatory pre-Adhan countdown: counts down to `until` (a Date). Not cancellable. */
    }, {
      key: "_countdown",
      value: function _countdown(until, label) {
        return __async(this, null, /*#__PURE__*/_regenerator().m(function _callee10() {
          var box, left;
          return _regenerator().w(function (_context10) {
            while (1) switch (_context10.n) {
              case 0:
                box = this.overlay.querySelector(".seq-countdown");
                this.overlay.classList.add("counting");
                this.onStatus(label);
              case 1:
                left = Math.max(0, Math.ceil((until.getTime() - Date.now()) / 1e3));
                box.textContent = String(left);
                _context10.n = 2;
                return wait(Math.min(250, Math.max(50, until.getTime() - Date.now())));
              case 2:
                if (left > 0) {
                  _context10.n = 1;
                  break;
                }
              case 3:
                this.overlay.classList.remove("counting");
                box.textContent = "";
              case 4:
                return _context10.a(2);
            }
          }, _callee10, this);
        }));
      }
      /** Run the full sequence for one prayer. `cfg` is one entry of DEFAULT_SEQUENCE shape.
       *  opts.countdownUntil (Date) shows the mandatory 30 s countdown first, then the Adhan starts at that instant. */
    }, {
      key: "run",
      value: function run(_0, _1, _2) {
        return __async(this, arguments, function (prayer, cfg2, labels) {
          var _this2 = this;
          var opts = arguments.length > 3 && arguments[3] !== undefined ? arguments[3] : {};
          return /*#__PURE__*/_regenerator().m(function _callee11() {
            var _a, _b, _iterator1, _step1, x, _t11;
            return _regenerator().w(function (_context11) {
              while (1) switch (_context11.p = _context11.n) {
                case 0:
                  try {
                    if (window.__ptv) window.__ptv.post({
                      phase: "seq.run",
                      prayer: prayer
                    });
                  } catch (e) {}
                  if (!_this2.running) {
                    _context11.n = 1;
                    break;
                  }
                  return _context11.a(2, false);
                case 1:
                  _this2.running = true;
                  _this2.cancelled = false;
                  _this2.counting = false;
                  _this2.overlay.classList.remove("hidden");
                  _context11.p = 2;
                  if (!opts.countdownUntil) {
                    _context11.n = 4;
                    break;
                  }
                  _this2.counting = true;
                  _context11.n = 3;
                  return _this2._countdown(opts.countdownUntil, labels.countdown);
                case 3:
                  _this2.counting = false;
                case 4:
                  if (!cfg2.adhan) {
                    _context11.n = 5;
                    break;
                  }
                  _context11.n = 5;
                  return _this2._play(cfg2.adhan, cfg2.volume, labels.adhan);
                case 5:
                  if (!(cfg2.duaaEnabled && cfg2.duaa && !_this2.cancelled)) {
                    _context11.n = 7;
                    break;
                  }
                  if (!(cfg2.delayBeforeDuaa > 0)) {
                    _context11.n = 6;
                    break;
                  }
                  _this2.onStatus(labels.wait);
                  _context11.n = 6;
                  return _this2._cancellableWait(cfg2.delayBeforeDuaa * 1e3);
                case 6:
                  _context11.n = 7;
                  return _this2._play(cfg2.duaa, (_a = cfg2.duaaVolume) != null ? _a : cfg2.volume, labels.duaa);
                case 7:
                  _iterator1 = _createForOfIteratorHelper(cfg2.extras || []);
                  _context11.p = 8;
                  _iterator1.s();
                case 9:
                  if ((_step1 = _iterator1.n()).done) {
                    _context11.n = 14;
                    break;
                  }
                  x = _step1.value;
                  if (!_this2.cancelled) {
                    _context11.n = 10;
                    break;
                  }
                  return _context11.a(3, 14);
                case 10:
                  if (!(!x.enabled || !x.src)) {
                    _context11.n = 11;
                    break;
                  }
                  return _context11.a(3, 13);
                case 11:
                  if (!(cfg2.delayBetweenExtras > 0)) {
                    _context11.n = 12;
                    break;
                  }
                  _context11.n = 12;
                  return _this2._cancellableWait(cfg2.delayBetweenExtras * 1e3);
                case 12:
                  _context11.n = 13;
                  return _this2._play(x.src, (_b = x.volume) != null ? _b : cfg2.volume, x.label || labels.extra);
                case 13:
                  _context11.n = 9;
                  break;
                case 14:
                  _context11.n = 16;
                  break;
                case 15:
                  _context11.p = 15;
                  _t11 = _context11.v;
                  _iterator1.e(_t11);
                case 16:
                  _context11.p = 16;
                  _iterator1.f();
                  return _context11.f(16);
                case 17:
                  _context11.p = 17;
                  _this2.running = false;
                  _this2.overlay.classList.add("hidden");
                  _this2.overlay.querySelector(".seq-stage").replaceChildren();
                  _this2.onStatus("");
                  return _context11.f(17);
                case 18:
                  return _context11.a(2, true);
              }
            }, _callee11, null, [[8, 15, 16, 17], [2,, 17, 18]]);
          })();
        });
      }
    }, {
      key: "_cancellableWait",
      value: function _cancellableWait(ms) {
        return __async(this, null, /*#__PURE__*/_regenerator().m(function _callee12() {
          var step, t2;
          return _regenerator().w(function (_context12) {
            while (1) switch (_context12.n) {
              case 0:
                step = 250;
                t2 = 0;
              case 1:
                if (!(t2 < ms && !this.cancelled)) {
                  _context12.n = 3;
                  break;
                }
                _context12.n = 2;
                return wait(step);
              case 2:
                t2 += step;
                _context12.n = 1;
                break;
              case 3:
                return _context12.a(2);
            }
          }, _callee12, this);
        }));
      }
      /** Stop immediately (Back button). */
    }, {
      key: "cancel",
      value: function cancel() {
        if (this.counting) return;
        this.cancelled = true;
        if (this.el) {
          try {
            this.el.pause();
            this.el.dispatchEvent(new Event("ended"));
          } catch (e) {}
        }
      }
    }]);
  }();

  // js/scheduler.js
  var KEY2 = "prayertv.fired.v1";
  var GRACE_MS = 3 * 60 * 1e3;
  var LEAD_MS = 30 * 1e3;
  function loadFired() {
    try {
      return JSON.parse(localStorage.getItem(KEY2) || "{}");
    } catch (e) {
      return {};
    }
  }
  function saveFired(f) {
    try {
      localStorage.setItem(KEY2, JSON.stringify(f));
    } catch (e) {}
  }
  var Scheduler = /*#__PURE__*/function () {
    /**
     * @param getTodayTimes  () => { fajr: Date, dhuhr: Date, ... } for the current local day
     * @param getDayKey      () => 'YYYY-M-D' in the app's time zone
     * @param onFire         (prayer, scheduledDate) => Promise  — called once per prayer per day
     */
    function Scheduler(getTodayTimes, getDayKey, onFire) {
      _classCallCheck(this, Scheduler);
      this.getTodayTimes = getTodayTimes;
      this.getDayKey = getDayKey;
      this.onFire = onFire;
      this.fired = loadFired();
      this.timer = null;
    }
    return _createClass(Scheduler, [{
      key: "start",
      value: function start() {
        var _this3 = this;
        if (!this.timer) this.timer = setInterval(function () {
          return _this3.check();
        }, 1e3);
        this.check();
      }
    }, {
      key: "stop",
      value: function stop() {
        clearInterval(this.timer);
        this.timer = null;
      }
    }, {
      key: "markFired",
      value: function markFired(prayer, dayKey) {
        var keep = {};
        keep[dayKey] = __spreadProps(__spreadValues({}, this.fired[dayKey] || {}), _defineProperty({}, prayer, Date.now()));
        this.fired = keep;
        saveFired(keep);
      }
    }, {
      key: "hasFired",
      value: function hasFired(prayer, dayKey) {
        return !!(this.fired[dayKey] && this.fired[dayKey][prayer]);
      }
    }, {
      key: "check",
      value: function check() {
        var now = Date.now();
        var dayKey = this.getDayKey();
        var times = this.getTodayTimes();
        for (var _i7 = 0, _arr2 = ["fajr", "dhuhr", "asr", "maghrib", "isha"]; _i7 < _arr2.length; _i7++) {
          var p = _arr2[_i7];
          var at = times[p].getTime();
          if (now < at - LEAD_MS) continue;
          if (now - at > GRACE_MS) continue;
          if (this.hasFired(p, dayKey)) continue;
          this.markFired(p, dayKey);
          this.onFire(p, new Date(at));
          return;
        }
      }
    }]);
  }();

  // js/diagnostics.js
  var KEY3 = "prayertv.diag.v1";
  var log = [];
  try {
    log = JSON.parse(localStorage.getItem(KEY3) || "[]");
  } catch (e) {}
  function record(kind) {
    var detail = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : "";
    var ts = (/* @__PURE__ */new Date()).toISOString().replace("T", " ").slice(0, 19);
    log.push({
      ts: ts,
      kind: kind,
      detail: String(detail).slice(0, 160)
    });
    if (log.length > 400) log = log.slice(-400);
    try {
      localStorage.setItem(KEY3, JSON.stringify(log));
    } catch (e) {}
  }
  function getLog() {
    return log;
  }
  function clearLog() {
    log = [];
    try {
      localStorage.removeItem(KEY3);
    } catch (e) {}
  }
  function installLifecycleTracking() {
    var _a;
    record("boot", ((_a = navigator.userAgent.match(/Chrome\/[\d.]+/)) == null ? void 0 : _a[0]) || "");
    document.addEventListener("visibilitychange", function () {
      return record("visibility", document.hidden ? "hidden" : "visible");
    });
    window.addEventListener("pagehide", function () {
      return record("pagehide");
    });
    window.addEventListener("pageshow", function () {
      return record("pageshow");
    });
    window.addEventListener("blur", function () {
      return record("blur");
    });
    window.addEventListener("focus", function () {
      return record("focus");
    });
    document.addEventListener("webOSRelaunch", function (e) {
      return record("relaunch", JSON.stringify(e.detail || {}));
    });
    var last = Date.now();
    setInterval(function () {
      var now = Date.now(),
        gap = now - last;
      last = now;
      if (gap > 9e4) record("frozen", "JS paused for ".concat(Math.round(gap / 1e3), "s (hidden=").concat(document.hidden, ")"));
    }, 3e4);
  }
  var PROBES = [["audio: get volume", "luna://com.webos.audio/getVolume", {}], ["audio: get status", "luna://com.webos.service.audio/getStatus", {}], ["system: settings (locale)", "luna://com.webos.settingsservice/getSystemSettings", {
    keys: ["localeInfo"]
  }], ["tv: power state", "luna://com.webos.service.tvpower/power/getPowerState", {}], ["app: foreground app", "luna://com.webos.applicationManager/getForegroundAppInfo", {}], ["app: launch self", "luna://com.webos.applicationManager/launch", {
    id: "com.ahmad.prayertv"
  }], ["alarm: list", "luna://com.webos.service.alarm/list", {}], ["screensaver: status", "luna://com.webos.service.tvpower/power/getScreenSaverState", {}]];
  function runProbes(onLine) {
    return __async(this, null, /*#__PURE__*/_regenerator().m(function _callee13() {
      var _i8, _PROBES, _PROBES$_i, label, uri, params, line, r, ok, _t12;
      return _regenerator().w(function (_context13) {
        while (1) switch (_context13.p = _context13.n) {
          case 0:
            _i8 = 0, _PROBES = PROBES;
          case 1:
            if (!(_i8 < _PROBES.length)) {
              _context13.n = 7;
              break;
            }
            _PROBES$_i = _slicedToArray(_PROBES[_i8], 3), label = _PROBES$_i[0], uri = _PROBES$_i[1], params = _PROBES$_i[2];
            line = void 0;
            _context13.p = 2;
            _context13.n = 3;
            return Promise.race([lunaCall(uri, params), new Promise(function (_, rej) {
              return setTimeout(function () {
                return rej(new Error("timeout"));
              }, 4e3);
            })]);
          case 3:
            r = _context13.v;
            ok = r && (r.returnValue === true || r.returnValue === void 0);
            line = "".concat(ok ? "ALLOWED " : "DENIED  ", " ").concat(label, " \u2192 ").concat(JSON.stringify(r).slice(0, 110));
            _context13.n = 5;
            break;
          case 4:
            _context13.p = 4;
            _t12 = _context13.v;
            line = "DENIED   ".concat(label, " \u2192 ").concat(_t12.message || _t12);
          case 5:
            record("probe", line);
            onLine(line);
          case 6:
            _i8++;
            _context13.n = 1;
            break;
          case 7:
            return _context13.a(2);
        }
      }, _callee13, null, [[2, 4]]);
    }));
  }

  // js/app.js
  var $ = function $(id) {
    return document.getElementById(id);
  };
  var S = loadSettings();
  if (!S.sequence) {
    S.sequence = JSON.parse(JSON.stringify(DEFAULT_SEQUENCE));
    saveSettings(S);
  }
  var t = makeT(S.lang);
  var hadithIdx = -1;
  var hadithBrowseOffset = 0;
  var hadithHidden = false;
  var settingsOpen = false;
  var settingsFocus = 0;
  var simOpen = false;
  var simFocus = 0;
  var diagOpen = false;
  var lastRenderedDay = "";
  function localHour() {
    return (/* @__PURE__ */new Date()).getHours();
  }
  function isQuiet() {
    var q = S.quiet;
    if (!q || !q.enabled) return false;
    var h = localHour();
    return q.start <= q.end ? h >= q.start && h < q.end : h >= q.start || h < q.end;
  }
  var guard = startOledGuard($("app"), $("dim"), function () {
    return S;
  }, isQuiet);
  function cfg() {
    return __spreadProps(__spreadValues({}, S.location), {
      method: S.method,
      asr: S.asr,
      highLat: S.highLat,
      offsets: S.offsets
    });
  }
  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }
  function fmt12(d, ar, h24) {
    var h = d.getHours(),
      m = d.getMinutes();
    if (h24) return pad2(h) + ":" + pad2(m);
    var ap = ar ? h < 12 ? "\u0635" : "\u0645" : h < 12 ? "AM" : "PM";
    var hh = h % 12;
    if (hh === 0) hh = 12;
    return hh + ":" + pad2(m) + " " + ap;
  }
  function fmtTime(d) {
    return fmt12(d, S.lang === "ar", S.clock24);
  }
  function fmtClock(d) {
    return fmt12(d, false, S.clock24);
  }
  var pad = function pad(n) {
    return String(n).padStart(2, "0");
  };
  var ICONS = {
    fajr: "\uD83C\uDF05",
    dhuhr: "\u2600",
    asr: "\u26C5",
    maghrib: "\uD83C\uDF07",
    isha: "\uD83C\uDF19"
  };
  var nightKey = "";
  function applyLang() {
    t = makeT(S.lang);
    document.documentElement.lang = S.lang;
    $("app").classList.toggle("rtl", S.lang === "ar");
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      return el.textContent = t(el.dataset.i18n);
    });
    $("next-label").textContent = t("next");
    $("location").textContent = "".concat(S.location.label, " \xB7 ").concat((METHODS[S.method] || METHODS.ISNA).name);
    $("hadith-title").textContent = t("hadith_title");
    $("verse-title").textContent = t("verse_title");
    lastRenderedDay = "";
    nightKey = "";
    verseKey = "";
  }
  function timeHTML(d) {
    var str = fmtTime(d);
    var m = str.match(/^(.*?)\s*([AP]M|ص|م)$/i);
    return m ? "".concat(m[1], "<small>").concat(m[2], "</small>") : str;
  }
  function renderPrayers(today, nextName, diffSec, nextAt) {
    var dayKey = JSON.stringify(ymdInZone(/* @__PURE__ */new Date(), S.location.timeZone)) + S.lang + S.clock24 + JSON.stringify(S.offsets) + S.method + S.asr + S.highLat + (nextAt ? nextAt.getTime() : "");
    if (dayKey !== lastRenderedDay) {
      $("prayers").innerHTML = PRAYERS.map(function (p) {
        return "\n      <div class=\"prayer\" id=\"p-".concat(p, "\">\n        <div class=\"ico\">").concat(ICONS[p], "</div>\n        <div class=\"name\">").concat(t(p), "</div>\n        <div class=\"time\">").concat(timeHTML(p === nextName && nextAt ? nextAt : today.times[p]), "</div>\n        <div class=\"left\" id=\"left-").concat(p, "\"></div>\n      </div>");
      }).join("");
      lastRenderedDay = dayKey;
    }
    var now = Date.now();
    PRAYERS.forEach(function (p, i) {
      var el = $("p-" + p);
      var passed = today.times[p].getTime() <= now;
      el.classList.toggle("passed", passed && p !== nextName);
      el.classList.toggle("next", p === nextName);
      var nextOfThis = PRAYERS[i + 1] ? today.times[PRAYERS[i + 1]].getTime() : Infinity;
      el.classList.toggle("current", passed && now < nextOfThis);
      if (p === nextName) $("left-" + p).textContent = "".concat(t("in_"), " ").concat(pad(Math.floor(diffSec / 3600)), ":").concat(pad(Math.floor(diffSec / 60) % 60), ":").concat(pad(diffSec % 60));
    });
  }
  function renderNight(today) {
    var el = document.querySelector(".night-panel");
    if (!S.showNight) {
      el.classList.add("hidden");
      return;
    }
    el.classList.remove("hidden");
    var key = JSON.stringify(ymdInZone(/* @__PURE__ */new Date(), S.location.timeZone)) + S.lang + S.clock24 + S.method + S.highLat;
    if (key === nightKey) return;
    nightKey = key;
    var n = nightTimes(ymdInZone(/* @__PURE__ */new Date(), S.location.timeZone), cfg());
    $("sunrise-t").textContent = fmtTime(today.times.sunrise);
    $("n1").textContent = fmtTime(n.firstThirdEnd);
    $("n2").textContent = fmtTime(n.midnight);
    $("n3").textContent = fmtTime(n.lastThirdStart);
  }
  function fitText(bodyId, arId, enId) {
    var arMax = arguments.length > 3 && arguments[3] !== undefined ? arguments[3] : 34;
    var enMax = arguments.length > 4 && arguments[4] !== undefined ? arguments[4] : 23;
    var min = arguments.length > 5 && arguments[5] !== undefined ? arguments[5] : 14;
    var body = $(bodyId),
      ar = $(arId),
      en = $(enId);
    var scale = 1;
    for (var i = 0; i < 24; i++) {
      ar.style.fontSize = Math.max(min, arMax * scale) + "px";
      en.style.fontSize = Math.max(min, enMax * scale) + "px";
      if (body.scrollHeight <= body.clientHeight + 1 || arMax * scale <= min) break;
      scale -= 0.06;
    }
  }
  var verseKey = "";
  function renderVerse() {
    var box = $("verse");
    if (!S.showVerse) {
      box.classList.add("hidden");
      return;
    }
    box.classList.remove("hidden");
    var v = verseOfDay(/* @__PURE__ */new Date(), S.location.timeZone);
    $("verse-title").textContent = t("verse_title");
    if (!v) {
      $("verse-ar").textContent = "";
      $("verse-en").textContent = t("verse_none");
      $("verse-ref").textContent = "";
      return;
    }
    var key = v.surah + ":" + v.ayah + S.lang + S.hadithMode;
    if (key === verseKey) return;
    verseKey = key;
    $("verse-ar").textContent = v.arabic || "";
    $("verse-en").textContent = S.hadithMode === "ar" ? "" : v.english || "";
    $("verse-ref").textContent = S.lang === "ar" ? "\u0633\u0648\u0631\u0629 ".concat(v.surahAr, " (").concat(v.surah, ") \xB7 \u0627\u0644\u0622\u064A\u0629 ").concat(v.ayah) : "Surah ".concat(v.surahEn, " (").concat(v.surah, ":").concat(v.ayah, ")");
    fitText("verse-body", "verse-ar", "verse-en");
  }
  function renderHadith() {
    var box = $("hadith");
    document.querySelector(".bottom").classList.toggle("hadith-hidden", hadithHidden || S.hadithMode === "off");
    if (hadithHidden || S.hadithMode === "off" || hadithCount() === 0) {
      if (hadithCount() === 0 && !hadithHidden && S.hadithMode !== "off") {
        $("hadith-ar").textContent = "";
        $("hadith-en").textContent = t("hadith_none");
        $("hadith-ref").textContent = "";
      }
      if (hadithHidden || S.hadithMode === "off") return;
      return;
    }
    var base = indexFor(/* @__PURE__ */new Date(), S.hadithRotate, S.location.timeZone, prayersPassedToday());
    var h = hadithAt(base + hadithBrowseOffset);
    if (!h) return;
    box.classList.remove("ar-only", "en-only", "long", "xlong");
    if (S.hadithMode === "ar") box.classList.add("ar-only");
    if (S.hadithMode === "en") box.classList.add("en-only");
    var len = (S.hadithMode === "en" ? 0 : (h.arabic || "").length) + (S.hadithMode === "ar" ? 0 : (h.english || "").length);
    $("hadith-ar").textContent = h.arabic || "";
    $("hadith-en").textContent = h.english || "";
    var ref = "".concat(h.collection, " ").concat(h.number) + (h.grade ? " \xB7 ".concat(t("grade"), ": ").concat(h.grade) : "") + (hadithBrowseOffset ? "  (".concat(hadithBrowseOffset > 0 ? "+" : "").concat(hadithBrowseOffset, ")") : "");
    $("hadith-ref").textContent = ref;
    fitText("hadith-body", "hadith-ar", "hadith-en");
  }
  function prayersPassedToday() {
    var now = /* @__PURE__ */new Date();
    var tt = computeTimes(ymdInZone(now, S.location.timeZone), cfg());
    return PRAYERS.filter(function (p) {
      return tt.times[p] <= now;
    }).length;
  }
  function tick() {
    var now = /* @__PURE__ */new Date();
    var ck = fmtClock(now);
    var cm = ck.match(/^(.*?)\s*([AP]M)$/i);
    $("clock").innerHTML = cm ? "".concat(cm[1], "<small>").concat(cm[2], "</small>") : ck;
    var g = gregorianString(now, S.lang, S.location.timeZone);
    $("greg").textContent = g;
    $("greg2").textContent = g;
    $("hijri").textContent = hijriString(now, S.lang, S.hijriOffset, S.location.timeZone);
    var np = nextPrayer(now, cfg());
    var diff = Math.max(0, Math.floor((np.at - now) / 1e3));
    $("cd-h").textContent = pad(Math.floor(diff / 3600));
    $("cd-m").textContent = pad(Math.floor(diff / 60) % 60);
    $("cd-s").textContent = pad(diff % 60);
    $("next-name").textContent = t(np.name);
    $("next-time").textContent = fmtTime(np.at) + (np.tomorrow ? " \xB7 ".concat(t("tomorrow")) : "");
    renderPrayers(np.today, np.name, diff, np.tomorrow ? np.at : null);
    var hi = indexFor(now, S.hadithRotate, S.location.timeZone, prayersPassedToday());
    if (hi !== hadithIdx) {
      hadithIdx = hi;
      hadithBrowseOffset = 0;
      renderHadith();
    }
    renderNight(np.today);
    renderVerse();
    chimeCheck(now);
  }
  function renderSettings() {
    var defs = settingDefs(t);
    settingsFocus = Math.max(0, Math.min(settingsFocus, defs.length - 1));
    var list = $("settings-list");
    list.innerHTML = defs.map(function (d, i) {
      var v = getPath(S, d.id);
      var shown = d.type === "action" ? "\u25B6" : d.show ? d.show(v) : String(v);
      return "<div class=\"setting ".concat(i === settingsFocus ? "focus" : "", " ").concat(d.sub ? "sub" : "", "\"><span>").concat(d.label, "</span><span class=\"val\">\u25C0 ").concat(shown, " \u25B6</span></div>");
    }).join("");
    keepFocusVisible(list);
  }
  function keepFocusVisible(list) {
    list.style.transform = "";
    var f = list.querySelector(".focus");
    if (!f) return;
    list.scrollTop = Math.max(0, f.offsetTop - list.clientHeight / 2 + f.offsetHeight / 2);
  }
  function changeSetting(dir) {
    var d = settingDefs(t)[settingsFocus];
    if (d.type === "action") {
      toggleSettings(false);
      if (d.id === "downloadLib") ensureLibraries(true);else if (d.id === "openQuran" && window.QuranUI) window.QuranUI.open();
      return;
    }
    var v = getPath(S, d.id);
    if (d.type === "cycle") {
      var i = d.list.indexOf(v);
      v = d.list[((i + dir) % d.list.length + d.list.length) % d.list.length];
    } else {
      v = Math.min(d.max, Math.max(d.min, +(v + dir * d.step).toFixed(2)));
    }
    setPath(S, d.id, v);
    saveSettings(S);
    if (d.id === "cityId") {
      var c = cityById(v);
      S.location = {
        lat: c.lat,
        lng: c.lng,
        timeZone: c.tz,
        label: c.label.split(",")[0]
      };
      S.method = c.method;
      saveSettings(S);
      applyLang();
      nightKey = "";
      hadithIdx = -1;
      scheduler.fired = {};
    }
    if (d.id === "lang") applyLang();
    if (d.id === "keepAlive") applyKeepAlive();
    lastRenderedDay = "";
    verseKey = "";
    nightKey = "";
    renderSettings();
    tick();
    renderHadith();
    publishSchedule();
  }
  function toggleSettings(open) {
    settingsOpen = open;
    $("settings").classList.toggle("hidden", !open);
    if (open) renderSettings();
  }
  var seq = new Sequencer($("seq"), function (status) {
    $("seq-status").textContent = status;
  });
  function seqLabels() {
    return {
      countdown: t("seq_countdown"),
      adhan: t("seq_adhan"),
      duaa: t("seq_duaa"),
      wait: t("seq_wait"),
      extra: t("seq_extra")
    };
  }
  var awakeVideo = null;
  function startAwake() {
    return __async(this, null, /*#__PURE__*/_regenerator().m(function _callee14() {
      var pv, a;
      return _regenerator().w(function (_context14) {
        while (1) switch (_context14.n) {
          case 0:
            try {
              awakeVideo = document.createElement("video");
              Object.assign(awakeVideo, {
                src: "media/awake.mp4",
                loop: true,
                playsInline: true,
                className: "seq-awake"
              });
              awakeVideo.volume = 0.01;
              $("seq").prepend(awakeVideo);
              pv = awakeVideo.play();
              if (pv && pv.catch) pv.catch(function () {});
              record("awake", "video started");
            } catch (e) {
              record("awake", "video blocked: " + (e.message || e));
            }
            a = $("keepalive");
            if (!a.getAttribute("src")) a.src = "media/silence.mp3";
            a.volume = 0.01;
            a.play().catch(function () {});
          case 1:
            return _context14.a(2);
        }
      }, _callee14);
    }));
  }
  function stopAwake() {
    if (awakeVideo) {
      try {
        awakeVideo.pause();
        awakeVideo.remove();
      } catch (e) {}
      awakeVideo = null;
    }
    applyKeepAlive();
  }
  function playPrayer(prayer) {
    var mode = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : "full";
    var countdownUntil = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : null;
    return __async(this, null, /*#__PURE__*/_regenerator().m(function _callee15() {
      var c, t0;
      return _regenerator().w(function (_context15) {
        while (1) switch (_context15.p = _context15.n) {
          case 0:
            try {
              if (window.__ptv) window.__ptv.post({
                phase: "playPrayer",
                prayer: prayer,
                mode: mode,
                cd: !!countdownUntil
              });
            } catch (e) {}
            c = __spreadValues({}, S.sequence[prayer]);
            if (mode === "adhan") c.duaaEnabled = false, c.extras = [];
            if (mode === "duaa") c.adhan = null, c.extras = [], c.delayBeforeDuaa = 0;
            $("seq-prayer").textContent = S.lang === "ar" ? PRAYER_AR[prayer] : "".concat(t(prayer), "  ").concat(PRAYER_AR[prayer]);
            guard.touch();
            record("play", "".concat(prayer, " ").concat(mode));
            t0 = Date.now();
            startAwake();
            try {
              if (window.__ptv) window.__ptv.post({
                phase: "calling-seq.run",
                adhan: c.adhan
              });
            } catch (e) {}
            _context15.p = 1;
            _context15.n = 2;
            return seq.run(prayer, c, seqLabels(), countdownUntil ? {
              countdownUntil: countdownUntil
            } : {});
          case 2:
            _context15.p = 2;
            stopAwake();
            return _context15.f(2);
          case 3:
            record("play-done", "".concat(prayer, " after ").concat(Math.round((Date.now() - t0) / 1e3), "s"));
            if (S.piUrl) fetch(S.piUrl.replace(/\/$/, "") + "/done", {
              method: "POST",
              headers: {
                "Content-Type": "text/plain"
              },
              body: JSON.stringify({
                prayer: prayer,
                mode: mode,
                seconds: Math.round((Date.now() - t0) / 1e3)
              })
            }).catch(function () {});
            guard.touch();
            tick();
            renderHadith();
          case 4:
            return _context15.a(2);
        }
      }, _callee15, null, [[1,, 2, 3]]);
    }));
  }
  var scheduler = new Scheduler(function () {
    return computeTimes(ymdInZone(/* @__PURE__ */new Date(), S.location.timeZone), cfg()).times;
  }, function () {
    var d = ymdInZone(/* @__PURE__ */new Date(), S.location.timeZone);
    return "".concat(d.year, "-").concat(d.month, "-").concat(d.day);
  }, function (prayer, at) {
    record("fire", prayer + (document.hidden ? " (hidden!)" : ""));
    if (S.autoAdhan && S.sequence[prayer].enabled && !seq.isRunning()) playPrayer(prayer, "full", at.getTime() > Date.now() ? at : null);
  });
  scheduler.start();
  var lastChimeSlot = -1;
  function chimeCheck(now) {
    var c = S.chime;
    if (!c || !c.enabled) return;
    var mins = Math.floor(now.getTime() / 6e4);
    if (mins % c.everyMinutes !== 0) return;
    if (mins === lastChimeSlot) return;
    lastChimeSlot = mins;
    if (seq.isRunning() || isQuiet()) return;
    var a = new Audio(c.src);
    a.volume = c.volume;
    a.play().then(function () {
      return record("chime");
    }).catch(function (e) {
      return record("chime-blocked", e.message);
    });
  }
  var SIM_ITEMS = PRAYERS.flatMap(function (p) {
    return [{
      p: p,
      mode: "full"
    }, {
      p: p,
      mode: "adhan"
    }, {
      p: p,
      mode: "duaa"
    }];
  });
  function renderSim() {
    simFocus = Math.max(0, Math.min(simFocus, SIM_ITEMS.length - 1));
    $("sim-list").innerHTML = SIM_ITEMS.map(function (it, i) {
      var label = it.mode === "full" ? "".concat(t(it.p), " \u2014 ").concat(t("sim_full")) : "".concat(t(it.p), " \u2014 ").concat(t(it.mode === "adhan" ? "sim_adhan_only" : "sim_duaa_only"));
      return "<div class=\"setting ".concat(i === simFocus ? "focus" : "", " ").concat(it.mode !== "full" ? "sub" : "", "\"><span>").concat(label, "</span><span class=\"val\">\u25B6</span></div>");
    }).join("");
    keepFocusVisible($("sim-list"));
  }
  function toggleSim(open) {
    simOpen = open;
    $("sim").classList.toggle("hidden", !open);
    if (open) renderSim();
  }
  function renderDiag() {
    var rows = getLog().slice(-30).map(function (r) {
      return "<div class=\"k-".concat(r.kind, "\">").concat(r.ts, "  ").concat(r.kind.padEnd(10), " ").concat(r.detail, "</div>");
    }).join("");
    $("diag-log").innerHTML = rows || "(no events yet)";
  }
  function toggleDiag(open) {
    diagOpen = open;
    $("diag").classList.toggle("hidden", !open);
    if (open) renderDiag();
  }
  function applyKeepAlive() {
    var a = $("keepalive");
    if (S.keepAlive) {
      if (!a.getAttribute("src")) a.src = "media/silence.mp3";
      a.volume = 0.01;
      a.play().then(function () {
        return record("keepalive", "playing");
      }).catch(function (e) {
        return record("keepalive-blocked", e.message);
      });
    } else {
      a.pause();
    }
  }
  document.addEventListener("keydown", function (e) {
    guard.touch();
    var raw = e.keyCode;
    var k = raw === 8 || raw === 10009 || raw === 27 || raw === 461 ? KEYS.BACK : raw;
    if (seq.isRunning()) {
      if (k === KEYS.BACK) seq.cancel();
      e.preventDefault();
      return;
    }
    if (diagOpen) {
      if (k === KEYS.BACK || k === 48) toggleDiag(false);else if (k === KEYS.OK) {
        $("diag-log").textContent = "Running probes\u2026";
        runProbes(function () {
          return renderDiag();
        });
      } else if (k === KEYS.GREEN) {
        clearLog();
        renderDiag();
      }
      e.preventDefault();
      return;
    }
    if (simOpen) {
      if (k === KEYS.BACK || k === KEYS.GREEN) toggleSim(false);else if (k === KEYS.UP) {
        simFocus--;
        renderSim();
      } else if (k === KEYS.DOWN) {
        simFocus++;
        renderSim();
      } else if (k === KEYS.OK) {
        var it = SIM_ITEMS[simFocus];
        toggleSim(false);
        playPrayer(it.p, it.mode, it.mode === "full" ? new Date(Date.now() + 3e4) : null);
      }
      e.preventDefault();
      return;
    }
    if (settingsOpen) {
      if (k === KEYS.BACK || k === KEYS.BLUE) {
        toggleSettings(false);
        e.preventDefault();
        return;
      }
      if (k === KEYS.UP) settingsFocus--;else if (k === KEYS.DOWN) settingsFocus++;else if (k === KEYS.LEFT) changeSetting(-1);else if (k === KEYS.RIGHT || k === KEYS.OK) changeSetting(1);
      renderSettings();
      e.preventDefault();
      return;
    }
    switch (k) {
      case KEYS.BLUE:
        toggleSettings(true);
        break;
      case KEYS.GREEN:
        toggleSim(true);
        break;
      case 48:
        toggleDiag(true);
        break;
      // '0' key
      case KEYS.YELLOW:
        S.lang = S.lang === "en" ? "ar" : "en";
        saveSettings(S);
        applyLang();
        tick();
        renderHadith();
        break;
      case KEYS.RED:
        hadithHidden = !hadithHidden;
        renderHadith();
        break;
      case KEYS.LEFT:
        hadithBrowseOffset--;
        renderHadith();
        break;
      case KEYS.RIGHT:
        hadithBrowseOffset++;
        renderHadith();
        break;
      case KEYS.BACK:
        e.preventDefault();
        break;
      // never exit on Back; this is a dashboard
      default:
        return;
    }
    e.preventDefault();
  });
  function buildSchedule() {
    var days = [];
    var _loop = function _loop() {
      var ymd = ymdInZone(new Date(Date.now() + d * 864e5), S.location.timeZone);
      var tt = computeTimes(ymd, cfg());
      days.push({
        day: "".concat(ymd.year, "-").concat(String(ymd.month).padStart(2, "0"), "-").concat(String(ymd.day).padStart(2, "0")),
        times: Object.fromEntries(PRAYERS.map(function (p) {
          return [p, tt.times[p].toISOString()];
        }))
      });
    };
    for (var d = 0; d < 2; d++) {
      _loop();
    }
    return {
      version: 1,
      generated: (/* @__PURE__ */new Date()).toISOString(),
      city: S.location.label,
      timeZone: S.location.timeZone,
      method: S.method,
      autoAdhan: S.autoAdhan,
      tvVolume: S.tvVolume,
      enabled: Object.fromEntries(PRAYERS.map(function (p) {
        return [p, !!S.sequence[p].enabled];
      })),
      countdownSeconds: 30,
      days: days
    };
  }
  function publishSchedule() {
    return __async(this, null, /*#__PURE__*/_regenerator().m(function _callee16() {
      var sched, r, _t13;
      return _regenerator().w(function (_context16) {
        while (1) switch (_context16.p = _context16.n) {
          case 0:
            sched = buildSchedule();
            try {
              localStorage.setItem("prayertv.schedule.v1", JSON.stringify(sched));
            } catch (e) {}
            if (!S.piUrl) {
              _context16.n = 4;
              break;
            }
            _context16.p = 1;
            _context16.n = 2;
            return fetch(S.piUrl.replace(/\/$/, "") + "/schedule", {
              method: "POST",
              headers: {
                "Content-Type": "text/plain"
              },
              body: JSON.stringify(sched)
            });
          case 2:
            r = _context16.v;
            record("schedule", r.ok ? "pushed to Pi" : "Pi replied " + r.status);
            _context16.n = 4;
            break;
          case 3:
            _context16.p = 3;
            _t13 = _context16.v;
            record("schedule", "Pi unreachable: " + (_t13.message || _t13).slice(0, 60));
          case 4:
            return _context16.a(2, sched);
        }
      }, _callee16, null, [[1, 3]]);
    }));
  }
  function handleLaunchParams(p) {
    try {
      if (typeof p === "string") p = JSON.parse(p);
    } catch (e) {
      return;
    }
    if (!p || !p.action) return;
    record("launch-param", JSON.stringify(p));
    if (p.action === "schedule") {
      publishSchedule();
      return;
    }
    if (p.action !== "play" || !PRAYERS.includes(p.prayer)) return;
    var cd = Number(p.countdown) || 0;
    if (seq.isRunning()) return;
    scheduler.markFired(p.prayer, scheduler.getDayKey());
    playPrayer(p.prayer, p.mode || "full", cd > 0 ? new Date(Date.now() + cd * 1e3) : null);
  }
  document.addEventListener("webOSRelaunch", function (e) {
    return handleLaunchParams(e.detail);
  });
  try {
    if (window.webOSSystem && webOSSystem.launchParams) handleLaunchParams(webOSSystem.launchParams);
  } catch (e) {}
  installLifecycleTracking();
  setTimeout(publishSchedule, 3e3);
  setInterval(publishSchedule, 6 * 3600 * 1e3);
  applyKeepAlive();
  onVisibility(function (visible) {
    if (visible) {
      tick();
      applyKeepAlive();
    }
  });
  applyLang();
  var downloading = false;
  function ensureLibraries() {
    var force = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : false;
    return __async(this, null, /*#__PURE__*/_regenerator().m(function _callee17() {
      var w, show, n, _t14;
      return _regenerator().w(function (_context17) {
        while (1) switch (_context17.p = _context17.n) {
          case 0:
            if (!downloading) {
              _context17.n = 1;
              break;
            }
            return _context17.a(2);
          case 1:
            if (!(!force && librariesLoaded())) {
              _context17.n = 2;
              break;
            }
            return _context17.a(2);
          case 2:
            downloading = true;
            w = $("devmode-warning");
            show = function show(m) {
              w.textContent = m;
              w.classList.remove("hidden");
            };
            _context17.p = 3;
            show(t("lib_downloading"));
            _context17.n = 4;
            return downloadLibraries(function (m) {
              return show(m + "  (" + (/* @__PURE__ */new Date()).toLocaleTimeString() + ")");
            });
          case 4:
            n = _context17.v;
            show("".concat(t("lib_done"), ": ").concat(n.hadith, " Hadith, ").concat(n.verses, " ").concat(t("verses")));
            hadithIdx = -1;
            verseKey = "";
            renderHadith();
            renderVerse();
            setTimeout(function () {
              return w.classList.add("hidden");
            }, 6e4);
            _context17.n = 6;
            break;
          case 5:
            _context17.p = 5;
            _t14 = _context17.v;
            show("".concat(t("lib_failed"), ": ").concat(_t14.message || _t14));
            if (!force) setTimeout(function () {
              return ensureLibraries();
            }, 10 * 60 * 1e3);
          case 6:
            _context17.p = 6;
            downloading = false;
            return _context17.f(6);
          case 7:
            return _context17.a(2);
        }
      }, _callee17, null, [[3, 5, 6, 7]]);
    }));
  }
  Promise.all([loadHadith(), loadVerses()]).then(function () {
    renderHadith();
    verseKey = "";
    renderVerse();
    ensureLibraries();
  });
  tick();
  setInterval(tick, 1e3);
})();
