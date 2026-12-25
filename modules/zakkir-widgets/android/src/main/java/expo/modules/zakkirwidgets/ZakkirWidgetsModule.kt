package expo.modules.zakkirwidgets

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Called from src/widgets/sync.ts and src/notifications/exact.ts. */
class ZakkirWidgetsModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("ZakkirWidgets")

    // Something the widgets show has changed.
    AsyncFunction("update") { snapshot: String ->
      Snapshot.save(context, snapshot)
      Widgets.refresh(context)
    }

    AsyncFunction("preview") { snapshot: String ->
      Widgets.preview(context, snapshot)
    }.runOnQueue(Queues.MAIN)

    // What was counted on the Tasbih widget since the last call.
    Function("takeTasbih") {
      Tasbih.take(context)
    }

    Function("exactAlarms") {
      ExactAlarms.allowed(context)
    }

    AsyncFunction("askExactAlarms") {
      ExactAlarms.ask(context)
    }.runOnQueue(Queues.MAIN)

    Function("canPin") {
      Widgets.canPin(context)
    }

    AsyncFunction("pin") { widget: String ->
      Widgets.pin(context, widget)
    }.runOnQueue(Queues.MAIN)
  }
}
