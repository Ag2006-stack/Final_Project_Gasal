# Design Patterns & OOP
1. **MVC:** src/routes/, src/controllers/, src/services/, src/models/.
2. **Singleton:** SupabaseSingleton (src/config/supabase.js).
3. **Factory Method:** PaymentGatewayFactory (src/patterns/PaymentGatewayFactory.js).
4. **Strategy:** DiscountContext (src/patterns/DiscountStrategy.js).
5. **Proxy:** AiDiscoveryProxy (src/patterns/AiDiscoveryProxy.js).
6. **OOP:** Abstract BaseEntity and BasePaymentProvider extended by MayaPaymentProvider and PayMongoPaymentProvider; Order composes OrderItem[].